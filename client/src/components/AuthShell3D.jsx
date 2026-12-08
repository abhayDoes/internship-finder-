import { Link } from 'react-router-dom';
import RadarScene3D from './RadarScene3D';

export default function AuthShell3D({ children }) {
  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white flex flex-col">
      <header className="max-w-[1160px] w-full mx-auto px-6 h-[72px] flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <img
            src="/launchpad-logo.jpg"
            alt="Launchpad logo"
            className="h-9 w-9 rounded-[9px] object-cover border border-white/15"
          />
          <span className="font-semibold text-[15px] tracking-tight text-white">
            Launchpad
          </span>
        </Link>

        <Link
          to="/"
          className="text-[14px] text-[#9a9a9a] hover:text-white transition-colors"
        >
          ← Back to home
        </Link>
      </header>

      <main className="flex-1 flex items-center py-8 sm:py-12">
        <div className="max-w-[1160px] w-full mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Interactive 3D orbital pipeline visual */}
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="space-y-4">
              <RadarScene3D
                variant="auth"
                className="h-[280px] sm:h-[360px] lg:h-[460px] w-full"
              />

              <div className="grid grid-cols-3 gap-3 rounded-[14px] border border-white/[0.08] bg-[#141414] px-4 py-3.5">
                <div>
                  <p className="text-[12px] text-[#9a9a9a]">Stages</p>
                  <p className="mt-0.5 font-mono text-[14px] text-white">Saved to Offer</p>
                </div>
                <div>
                  <p className="text-[12px] text-[#9a9a9a]">Focus</p>
                  <p className="mt-0.5 font-mono text-[14px] text-white">India tech</p>
                </div>
                <div>
                  <p className="text-[12px] text-[#9a9a9a]">Context</p>
                  <p className="mt-0.5 font-mono text-[14px] text-[#dafa9c]">Teams & roles</p>
                </div>
              </div>
            </div>
          </div>

          {/* Auth form card */}
          <div className="lg:col-span-6 order-1 lg:order-2 flex justify-center lg:justify-end">
            <div className="ir-enter w-full max-w-[440px] rounded-[20px] border border-white/[0.08] bg-[#1a1a1a] p-7 sm:p-8">
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
