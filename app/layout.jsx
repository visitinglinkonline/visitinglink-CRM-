import './team-picker.css';

import './globals.css';
import './final6-base.css';
import './final6-v68.css';
import './final6-tail.css';
import './react-exact-adapter.css';
import './billing-studio.css';
import './crm.css';
import './refined.css';
import './studio.css';
import './boards.css';

export const metadata = {
  title: 'Visitinglink',
  description: 'Sales, delivery, billing and team operations for Visitinglink',
  manifest: '/manifest.json',
  icons: {
    icon: '/assets/icon-192.png',
    apple: '/assets/apple-touch-icon.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#291653',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="v68-ui vl-refined">{children}</body>
    </html>
  );
}
import './calendar.css';
import './daily.css';

import './upgrade.css';
