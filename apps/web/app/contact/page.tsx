import type { Metadata } from 'next';
import { contactContent } from '@/content/public';
import { ContactForm } from '@/components/marketing/ContactForm';
import { PublicDocPage } from '@/components/marketing/doc/PublicDocPage';

export const metadata: Metadata = {
  title: contactContent.title,
  description: contactContent.description,
};

export default function ContactPage() {
  return (
    <PublicDocPage slug="contact">
      <div className="mt-8 border-t border-[var(--color-border)] pt-8">
        <ContactForm />
      </div>
    </PublicDocPage>
  );
}
