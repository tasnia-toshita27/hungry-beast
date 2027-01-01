import './globals.css';
import Providers from '@/components/Providers';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import MainContainer from '@/components/MainContainer';
import AiAssistant from '@/components/AiAssistant';

export const metadata = {
  title: 'HungryBeast — Online Food Delivery',
  description:
    'Modern minimalist full-stack online food delivery system with live tracking, SSLCommerz Sandbox, and role-scoped AI assistant.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <div className="app-shell">
            <Navbar />
            <MainContainer>{children}</MainContainer>
            <Footer />
            <AiAssistant />
          </div>
        </Providers>
      </body>
    </html>
  );
}
