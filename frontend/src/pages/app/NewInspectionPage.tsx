import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Camera, Compass, MapPin, Upload } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader } from '../../components/app/PageHeader';
import { ResponsibilityDisclaimer } from '../../components/app/RoadResponsibilityBadge';
import { useToast } from '../../components/app/Toast';
import { appConfig } from '../../config/appConfig';
import { dataRepository } from '../../services';
import type { Road, Severity } from '../../types/domain';

const SAMPLE_PHOTOS = [
  { label: 'Right-lane pothole (RW-02)', url: '/images/road/rw-02-pothole-inspection-960.jpg', w: 960, h: 720 },
  { label: 'Wide highway pothole (RW-01)', url: '/images/road/rw-01-hero-wide-1280.jpg', w: 1280, h: 720 },
  { label: 'Macro surface cracks (RW-03)', url: '/images/road/rw-03-macro-cracks-960.jpg', w: 960, h: 640 },
];

async function validateImageMagicBytes(file: File): Promise<boolean> {
  const buf = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buf);
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true;
  // WebP: RIFF....WEBP
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  return riff === 'RIFF' && webp === 'WEBP';
}

export const NewInspectionPage: React.FC = () => {
  const { requestContext } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { pushToast } = useToast();

  const [roads, setRoads] = useState<Road[]>([]);
  const [roadsLoading, setRoadsLoading] = useState(true);
  const [roadsError, setRoadsError] = useState<string | null>(null);
  const [roadId, setRoadId] = useState(searchParams.get('roadId') ?? '');
  const assignmentId = searchParams.get('assignmentId') ?? undefined;

  const [imageFile, setImageFile] = useState<File | undefined>();
  const [imageUrl, setImageUrl] = useState<string>(SAMPLE_PHOTOS[0].url);
  const [imageDims, setImageDims] = useState({ w: 960, h: 720 });
  const [fileError, setFileError] = useState<string | null>(null);

  const [latitude, setLatitude] = useState('12.9724');
  const [longitude, setLongitude] = useState('77.5975');
  const [locationSource, setLocationSource] = useState<'gps' | 'manual_pin'>('manual_pin');
  const [chainage, setChainage] = useState('CH 0+240');
  const [inspectionDate, setInspectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [severity, setSeverity] = useState<Severity | ''>('');
  const [submitting, setSubmitting] = useState(false);

  const loadRoads = React.useCallback(async () => {
    if (!requestContext) return;
    setRoadsLoading(true);
    setRoadsError(null);
    try {
      const list = await dataRepository.listRoads(requestContext);
      const sorted = [...list].sort((a, b) => {
        const aExt = a.responsibilityType === 'external' ? 1 : 0;
        const bExt = b.responsibilityType === 'external' ? 1 : 0;
        if (aExt !== bExt) return aExt - bExt;
        return a.code.localeCompare(b.code);
      });
      setRoads(sorted);
    } catch (err) {
      setRoadsError(err instanceof Error ? err.message : 'Unable to load roads.');
    } finally {
      setRoadsLoading(false);
    }
  }, [requestContext]);

  useEffect(() => {
    loadRoads();
  }, [loadRoads]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > appConfig.maxUploadBytes) {
      setFileError('File exceeds 15 MB upload limit.');
      return;
    }
    const validContent = await validateImageMagicBytes(file);
    if (!validContent) {
      setFileError('Invalid file content. Only JPEG, PNG, or WebP images are accepted.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImageDims({ w: img.naturalWidth || 1280, h: img.naturalHeight || 720 });
    };
    img.src = objectUrl;

    setImageFile(file);
    setImageUrl(objectUrl);
  };

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      pushToast('Browser geolocation is unavailable; enter coordinates manually.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(5));
        setLongitude(pos.coords.longitude.toFixed(5));
        setLocationSource('gps');
        pushToast('Location captured from device GPS.', 'success');
      },
      () => {
        pushToast('Location permission denied. Using manual coordinates.', 'info');
      }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestContext) return;
    if (!roadId) {
      pushToast('Select a road / segment before submitting.', 'error');
      return;
    }
    setSubmitting(true);

    try {
      let fileToUpload = imageFile;
      if (!fileToUpload && imageUrl.startsWith('/')) {
        const sampleRes = await fetch(imageUrl);
        if (sampleRes.ok) {
          const blob = await sampleRes.blob();
          const name = imageUrl.split('/').pop() || 'sample.jpg';
          fileToUpload = new File([blob], name, { type: blob.type || 'image/jpeg' });
        }
      }
      if (!fileToUpload) {
        throw new Error('Select or upload a road inspection photo before submitting.');
      }

      const uploaded = await dataRepository.uploadImage(requestContext, fileToUpload);

      const created = await dataRepository.createInspection(requestContext, {
        roadId,
        chainage,
        imageUrl: uploaded.imageUrl,
        imageWidth: uploaded.imageWidth || imageDims.w,
        imageHeight: uploaded.imageHeight || imageDims.h,
        latitude: Number(latitude) || 12.9716,
        longitude: Number(longitude) || 77.5946,
        locationSource,
        inspectionDate,
        notes: notes.trim() || 'Field road damage submission.',
        severity: severity || null,
        assignmentId,
        runAiDetection: true,
      });

      pushToast(`Inspection ${created.inspection.code} saved. Opening AI detection workspace…`, 'success');
      navigate(`/app/detection/${created.inspection.id}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[820px] mx-auto space-y-[20px]">
      <PageHeader
        eyebrow="Field Capture"
        title="New Road Inspection"
        subtitle="Capture or upload a road photograph, confirm location, and submit for AI-assisted pothole detection."
      />

      <form onSubmit={handleSubmit} className="space-y-[20px]">
        {/* Road & Chainage */}
        <div className="border border-outline bg-surface p-[18px] space-y-[14px]">
          <h2 className="font-display text-[17px] font-medium text-on-surface">
            1. Road & Location
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
            <div>
              <label htmlFor="ins-road" className="block text-[14px] font-medium mb-[4px]">
                Road / Segment
              </label>
              <select
                id="ins-road"
                required
                disabled={roadsLoading || roads.length === 0}
                value={roadId}
                onChange={(e) => setRoadId(e.target.value)}
                className="w-full px-[12px] py-[10px] border border-outline rounded text-[14px] bg-surface disabled:opacity-60"
              >
                <option value="">
                  {roadsLoading ? 'Loading roads…' : 'Select a road / segment…'}
                </option>
                {roads.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name} —{' '}
                    {r.responsibilityType === 'external'
                      ? 'External (observation only)'
                      : r.responsibilityType}
                  </option>
                ))}
              </select>
              {roadsError && (
                <div className="mt-[6px] flex items-center justify-between gap-[8px] text-[12px] text-[#B42318]">
                  <span className="inline-flex items-center gap-[4px]">
                    <AlertTriangle className="w-[13px] h-[13px]" />
                    {roadsError}
                  </span>
                  <button
                    type="button"
                    onClick={loadRoads}
                    className="underline font-medium"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
            <div>
              <label htmlFor="ins-chainage" className="block text-[14px] font-medium mb-[4px]">
                Chainage / Marker
              </label>
              <input
                id="ins-chainage"
                value={chainage}
                onChange={(e) => setChainage(e.target.value)}
                placeholder="e.g. CH 0+240"
                className="w-full px-[12px] py-[10px] border border-outline rounded text-[14px]"
              />
            </div>
          </div>

          <ResponsibilityDisclaimer />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-[12px] items-end">
            <div>
              <label htmlFor="ins-lat" className="block text-[13px] font-medium mb-[4px]">
                Latitude
              </label>
              <input
                id="ins-lat"
                value={latitude}
                onChange={(e) => {
                  setLatitude(e.target.value);
                  setLocationSource('manual_pin');
                }}
                className="w-full px-[12px] py-[9px] border border-outline rounded font-mono text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="ins-lng" className="block text-[13px] font-medium mb-[4px]">
                Longitude
              </label>
              <input
                id="ins-lng"
                value={longitude}
                onChange={(e) => {
                  setLongitude(e.target.value);
                  setLocationSource('manual_pin');
                }}
                className="w-full px-[12px] py-[9px] border border-outline rounded font-mono text-[13px]"
              />
            </div>
            <button
              type="button"
              onClick={handleUseLocation}
              className="h-[40px] px-[12px] border border-outline rounded bg-surface-soft hover:bg-primary-tint text-[13px] font-medium inline-flex items-center justify-center gap-[6px]"
            >
              <Compass className="w-[15px] h-[15px] text-primary" />
              Use my location
            </button>
          </div>
          <p className="font-mono text-[11px] text-on-surface-secondary inline-flex items-center gap-[6px]">
            <MapPin className="w-[12px] h-[12px]" />
            Source: {locationSource === 'gps' ? 'Device GPS' : 'Manual coordinates'} · EXIF GPS
            stripped unless confirmed.
          </p>
        </div>

        {/* Photo Upload */}
        <div className="border border-outline bg-surface p-[18px] space-y-[14px]">
          <h2 className="font-display text-[17px] font-medium text-on-surface">
            2. Road Photograph
          </h2>

          <div className="flex flex-wrap gap-[10px]">
            <label className="cursor-pointer inline-flex items-center gap-[8px] px-[14px] py-[10px] rounded bg-primary text-on-primary text-[14px] font-medium hover:bg-primary-hover">
              <Camera className="w-[16px] h-[16px]" />
              <span>Capture / Upload Photo</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <select
              aria-label="Or choose sample road image"
              value={imageFile ? '' : imageUrl}
              onChange={(e) => {
                const found = SAMPLE_PHOTOS.find((p) => p.url === e.target.value);
                if (found) {
                  setImageFile(undefined);
                  setImageUrl(found.url);
                  setImageDims({ w: found.w, h: found.h });
                }
              }}
              className="px-[12px] py-[9px] border border-outline rounded text-[13px] bg-surface"
            >
              {SAMPLE_PHOTOS.map((p) => (
                <option key={p.url} value={p.url}>
                  Sample: {p.label}
                </option>
              ))}
            </select>
          </div>

          {fileError && (
            <p role="alert" className="text-[13px] text-[#B42318]">
              {fileError}
            </p>
          )}

          <div className="bg-asphalt-950 border border-asphalt-700 p-[8px] flex justify-center">
            <img
              src={imageUrl}
              alt="Selected road inspection preview"
              className="max-h-[260px] w-auto object-contain rounded-none"
            />
          </div>
        </div>

        {/* Details & Initial Assessment */}
        <div className="border border-outline bg-surface p-[18px] space-y-[14px]">
          <h2 className="font-display text-[17px] font-medium text-on-surface">
            3. Field Notes & Initial Severity
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[14px]">
            <div>
              <label htmlFor="ins-date" className="block text-[14px] font-medium mb-[4px]">
                Inspection Date
              </label>
              <input
                id="ins-date"
                type="date"
                value={inspectionDate}
                onChange={(e) => setInspectionDate(e.target.value)}
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="ins-sev" className="block text-[14px] font-medium mb-[4px]">
                Initial Severity Override (Optional · AI suggestion runs on submit)
              </label>
              <select
                id="ins-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity | '')}
                className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px] bg-surface"
              >
                <option value="">Not set yet (use AI suggestion on review)</option>
                <option value="Low">Low</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ins-notes" className="block text-[14px] font-medium mb-[4px]">
              Field Notes
            </label>
            <textarea
              id="ins-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe lane position, standing water, or traffic impact…"
              className="w-full px-[12px] py-[9px] border border-outline rounded text-[14px]"
            />
          </div>

          <div className="pt-[8px] border-t border-outline flex flex-wrap items-center justify-between gap-[10px]">
            <span className="text-[12px] text-on-surface-secondary">
              AI pothole detection will run automatically on upload and attach an advisory severity.
            </span>

            <button
              type="submit"
              disabled={submitting || !roadId}
              className="inline-flex items-center gap-[8px] px-[18px] py-[11px] rounded bg-primary text-on-primary text-[15px] font-medium hover:bg-primary-hover disabled:opacity-50"
            >
              <Upload className="w-[16px] h-[16px]" />
              {submitting ? 'Submitting…' : 'Submit & Run AI Detection'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
