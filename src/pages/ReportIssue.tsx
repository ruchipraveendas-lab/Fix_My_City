import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { CheckCircle2, ImagePlus, MapPin, X } from 'lucide-react';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  type AppRoute,
  type Complaint,
  type ComplaintCategory,
  type ComplaintPriority,
} from '../types';
import { createComplaint } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface ReportIssueProps {
  onNavigate: (route: AppRoute) => void;
  onTrackCode: (code: string) => void;
}

export function ReportIssue({ onNavigate, onTrackCode }: ReportIssueProps) {
  const { isAuthenticated, token, user } = useAuth();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Road Damage');
  const [priority, setPriority] = useState<ComplaintPriority>('Medium');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<Complaint | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Photograph must be 5 MB or smaller.');
      return;
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const captureGps = () => {
    setLocationNote(null);
    if (!navigator.geolocation) {
      setLocationNote('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setLocationNote('Coordinates captured from your device.');
        setLocating(false);
      },
      () => {
        setLocationNote('Could not access location. Enter coordinates manually or leave blank.');
        setLocating(false);
      },
      { timeout: 8000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);

    if (title.trim().length < 5) {
      setError('Please enter a short issue title (at least 5 characters).');
      return;
    }
    if (location.trim().length < 4) {
      setError('Please provide the street address or nearest landmark.');
      return;
    }
    if (description.trim().length < 15) {
      setError('Please describe the issue in at least 15 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('priority', priority);
      formData.append('location', location.trim());
      formData.append('description', description.trim());
      if (latitude.trim()) formData.append('latitude', latitude.trim());
      if (longitude.trim()) formData.append('longitude', longitude.trim());
      if (photoFile) formData.append('photo', photoFile);

      const res = await createComplaint(token, formData);
      setSubmitted(res.complaint);
      clearPhoto();
      setTitle('');
      setLocation('');
      setLatitude('');
      setLongitude('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Sign in to report a local issue
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Creating a citizen account ensures you receive a private complaint history, direct
            status updates, and verified resolution tracking.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('auth')}
              className="px-5 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
            >
              Sign In or Register
            </button>
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              Track Existing ID
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Complaint submitted successfully
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Save your tracking ID below to follow municipal review and crew progress.
              </p>
            </div>
          </div>

          <div className="border border-slate-200 bg-slate-50 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Unique Complaint ID</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-0.5">
                {submitted.complaintCode}
              </p>
            </div>
            <div className="text-xs text-slate-600 sm:text-right space-y-0.5">
              <p className="font-medium text-slate-900">{submitted.category}</p>
              <p>{submitted.priority} priority</p>
              <p className="text-emerald-700 font-semibold">Status: {submitted.status}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onTrackCode(submitted.complaintCode)}
              className="px-5 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
            >
              Track This Complaint
            </button>
            {user?.role === 'citizen' && (
              <button
                type="button"
                onClick={() => onNavigate('mine')}
                className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-800 text-sm font-medium hover:bg-slate-50 cursor-pointer"
              >
                View My Complaints
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubmitted(null)}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Report Another Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
          Report a public issue
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          Include a clear location and photograph if available so municipal crews can respond
          accurately.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label htmlFor="report-title" className="block text-sm font-medium text-slate-800 mb-1.5">
              Issue title
            </label>
            <input
              id="report-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Example: Large pothole outside Central Library bus bay"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="report-category"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Category
            </label>
            <select
              id="report-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-priority"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Suggested priority
            </label>
            <select
              id="report-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {COMPLAINT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="report-location"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Street address or landmark
            </label>
            <input
              id="report-location"
              type="text"
              required
              maxLength={240}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Example: 245 Elm Street, Ward 2, opposite Post Office"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="report-lat" className="block text-sm font-medium text-slate-800 mb-1.5">
              Latitude <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="report-lat"
              type="text"
              inputMode="decimal"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              placeholder="47.610400"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="report-lng" className="text-sm font-medium text-slate-800">
                Longitude <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <button
                type="button"
                onClick={captureGps}
                disabled={locating}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer disabled:opacity-50"
              >
                <MapPin className="w-3.5 h-3.5" />
                {locating ? 'Locating...' : 'Use current location'}
              </button>
            </div>
            <input
              id="report-lng"
              type="text"
              inputMode="decimal"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              placeholder="-122.342100"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {locationNote && <p className="mt-1 text-xs text-slate-500">{locationNote}</p>}
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="report-description"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Description
            </label>
            <textarea
              id="report-description"
              required
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the size, duration, and any safety hazard for pedestrians or vehicles."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none resize-y"
            />
            <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums text-right">
              {description.length}/2000
            </p>
          </div>

          {/* Photo upload */}
          <div className="md:col-span-2">
            <span className="block text-sm font-medium text-slate-800 mb-1.5">
              Evidence photograph <span className="text-slate-400 font-normal">(JPG, PNG, WebP up to 5 MB)</span>
            </span>
            {photoPreview ? (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 max-w-md">
                <img
                  src={photoPreview}
                  alt="Preview of uploaded issue photograph"
                  className="w-full max-h-64 object-cover"
                />
                <button
                  type="button"
                  onClick={clearPhoto}
                  aria-label="Remove uploaded photograph"
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-slate-900/80 text-white hover:bg-slate-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="report-photo"
                className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors p-8 cursor-pointer text-center"
              >
                <ImagePlus className="w-7 h-7 text-slate-400 mb-2" />
                <span className="text-sm font-medium text-slate-800">
                  Click to attach a photograph
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  Stored securely on the server with safe file validation
                </span>
                <input
                  id="report-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Filing as <span className="font-medium text-slate-800">{user?.name}</span>
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate(user?.role === 'admin' ? 'admin' : 'mine')}
              className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
