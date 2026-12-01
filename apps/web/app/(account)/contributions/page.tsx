import { redirect } from 'next/navigation';

export default function ContributionsRedirectPage() {
  redirect('/profile?tab=contributions');
}
