import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy — Shop Assist',
  description:
    'Privacy Policy for Shop Assist (com.paynecomputervision.shopassist) by Payne Computer Vision, detailing data collection, camera/receipt handling, third-party processors, retention, and account deletion.',
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
