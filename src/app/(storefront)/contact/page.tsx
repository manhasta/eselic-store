'use client';

import React, { useState } from 'react';
import { useStore } from '@/components/StoreProvider';

export default function ContactPage() {
  const { showToast } = useStore();
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('tracking');
  const [name, setName] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, category, name, orderNumber, message }),
      });
      const data = await res.json();
      if (res.ok) {
        setCreatedTicket(data.ticketNumber);
        showToast(`Support ticket ${data.ticketNumber} created!`);
        setMessage('');
      } else {
        showToast(data.error || 'Could not submit inquiry');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="form-page">
      <h1 className="page-title">Contact Us</h1>
      <form className="form-card" onSubmit={handleSubmit}>
        {createdTicket && (
          <div className="mb-5 p-4 rounded-xl bg-[#ecf0e9] border border-[#c7d2bd] text-sm text-[#1f3a34]">
            Your support ticket <strong>{createdTicket}</strong> has been created! Our 24/7 support
            team will reply to <strong>{email}</strong> shortly.
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="contact-email">
            Email
          </label>
          <input
            id="contact-email"
            type="email"
            className="form-control"
            placeholder="Your email.."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <p className="form-helper">Please use your placed-order email so we can auto-link your order.</p>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="contact-subject">
            Subject
          </label>
          <select
            id="contact-subject"
            className="form-control"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            required
          >
            <option value="tracking">Where is my order? What is my tracking number?</option>
            <option value="cancel">I want to cancel / change my order.</option>
            <option value="damaged">I receive damaged, defective or wrong products.</option>
            <option value="others">Others.</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="contact-order">
            Order Number (Optional)
          </label>
          <input
            id="contact-order"
            type="text"
            className="form-control"
            placeholder="e.g. ESL-202688"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="contact-name">
            Name (Optional)
          </label>
          <input
            id="contact-name"
            type="text"
            className="form-control"
            placeholder="Your name.."
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="contact-message">
            Message
          </label>
          <textarea
            id="contact-message"
            className="form-control"
            placeholder="Your message.."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <button type="submit" disabled={submitting} className="btn-dark-submit">
          {submitting ? 'SUBMITTING...' : 'SUBMIT'}
        </button>
      </form>
    </section>
  );
}
