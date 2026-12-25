import React, { useState } from 'react';
import { api } from '../api/client';
import type { FeedbackCategory } from '../types/uvd';

const CATEGORIES: Array<{ id: FeedbackCategory; label: string; icon: string }> = [
  { id: 'improvement', label: 'Improvement', icon: 'lightbulb' },
  { id: 'complaint', label: 'Complaint', icon: 'report' },
  { id: 'bug', label: 'Bug Report', icon: 'bug_report' },
  { id: 'feature', label: 'Feature Request', icon: 'auto_awesome' },
  { id: 'query', label: 'Query / Takedown', icon: 'mail' },
];

export function FeedbackModal({
  open,
  autoPrompted,
  onClose,
  onToast,
}: {
  open: boolean;
  autoPrompted: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'success' | 'warning' | 'error') => void;
}) {
  const [category, setCategory] = useState<FeedbackCategory>('improvement');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      onToast('Please write a short message before submitting.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await api.submitFeedback({
        category,
        email: email.trim(),
        message: message.trim(),
      });
      setMessage('');
      onToast('Thank you! Your feedback has been submitted.', 'success');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to submit feedback', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/55 dark:bg-dark-scrim/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uvd-feedback-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-2xl p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-label text-label-sm mb-1.5">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                rate_review
              </span>
              <span>{autoPrompted ? 'Enjoying Universal Video Downloader?' : 'Feedback & Complaints'}</span>
            </span>
            <h3
              id="uvd-feedback-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Share Feedback, Complaint or Query
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Tell us how to improve UVD, report a bug, or send a takedown/complaint privately below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback dialog"
            className="w-8 h-8 rounded-DEFAULT flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          {/* Category Pills */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`clay-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {cat.icon}
                  </span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email (optional, for reply)"
            aria-label="Your email"
            className="clay-well w-full rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-light-primary"
          />

          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your feedback, suggestion, complaint, or URL query..."
            aria-label="Feedback message"
            className="clay-well w-full rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-3.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-light-primary"
          />

          {/* Legal Notice */}
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-md p-2.5 border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            Notice: Do not use UVD for copyrighted, fake, or illegal downloads. Users are solely responsible for content rights; this website is not liable for misuse.
          </p>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-DEFAULT bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-lg"
            >
              Maybe Later
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="clay-btn-primary px-5 py-2 rounded-DEFAULT font-label text-label-lg disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Submit Feedback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
