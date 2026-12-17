import logo from '../../assets/ruby_logo.png';
import { CartIcon, ShieldCheckIcon } from '../ui/icons.jsx';
import Wave from './Wave.jsx';

// Optional store-shelf photo: drop store_bg.jpg/.png/.webp into src/assets and
// it is picked up automatically. Without it a red gradient is shown.
const photos = import.meta.glob('../../assets/store_bg.{jpg,jpeg,png,webp}', {
  eager: true,
  import: 'default',
});
const storePhoto = Object.values(photos)[0] ?? null;

const STORE_NAME = "Ruby's Sari-Sari Store";
const TAGLINE = 'Bili na! Sulit pa!';

function Logo({ className }) {
  return (
    <img
      src={logo}
      alt={`${STORE_NAME} logo`}
      className={`rounded-full bg-white object-cover shadow-xl ring-4 ring-gold-400 ${className}`}
    />
  );
}

function Tagline({ className }) {
  return (
    <p className={`font-script -rotate-6 ${className}`}>
      {TAGLINE}
      <span
        aria-hidden="true"
        className="mx-auto mt-1 block h-1 w-3/4 rounded-full bg-linear-to-r from-transparent via-gold-400 to-transparent"
      />
    </p>
  );
}

// Desktop-only left panel: store photo (or gradient), logo and tagline.
function BrandPanel() {
  return (
    <div className="relative hidden flex-col items-center justify-center gap-8 overflow-hidden bg-linear-to-br from-ruby-700 via-ruby-800 to-ruby-900 p-10 lg:flex">
      {storePhoto && (
        <>
          <img src={storePhoto} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-br from-ruby-900/40 via-ruby-900/20 to-ruby-900/70" />
        </>
      )}
      <Wave className="absolute inset-x-0 top-0 h-20" />
      <Logo className="relative size-64 xl:size-72" />
      <Tagline className="relative text-center text-5xl text-white drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]" />
      <p className="absolute bottom-6 left-6 flex items-center gap-2 text-sm text-gold-200">
        <ShieldCheckIcon className="size-5" />
        Secure and reliable
      </p>
    </div>
  );
}

export default function AuthLayout({ title, subtitle, children }) {
  const pageBackground = storePhoto ? { backgroundImage: `url(${storePhoto})` } : undefined;

  return (
    <div
      className="relative flex min-h-dvh items-center justify-center bg-cream bg-cover bg-center lg:bg-[radial-gradient(ellipse_at_top,#f8e7c2,#e9d3b5_60%,#d9bf9c)] lg:p-8"
      style={pageBackground}
    >
      {storePhoto && <div className="absolute inset-0 hidden backdrop-blur-md lg:block" />}

      <div className="relative grid min-h-dvh w-full bg-cream lg:min-h-[600px] lg:max-w-5xl lg:grid-cols-2 lg:overflow-hidden lg:rounded-3xl lg:shadow-2xl lg:ring-1 lg:ring-gold-400/60">
        <BrandPanel />

        <main className="relative flex flex-col bg-cream bg-[radial-gradient(ellipse_at_top_right,#fff,transparent_60%)]">
          <Wave className="h-16 shrink-0 lg:absolute lg:inset-x-0 lg:top-0 lg:h-14" />

          {/* Mobile-only brand header */}
          <div className="-mt-6 flex flex-col items-center gap-3 px-6 lg:hidden">
            <Logo className="relative size-36 sm:size-44" />
            <Tagline className="text-center text-3xl text-ruby-700" />
          </div>

          <div className="relative z-10 flex flex-1 items-center justify-center px-5 pt-4 pb-6 lg:px-14 lg:py-20">
            <div className="w-full max-w-sm rounded-2xl bg-white/80 p-6 shadow-lg ring-1 ring-sand/60 lg:max-w-md lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0">
              <h1 className="font-display text-center text-3xl text-ruby-800 lg:text-4xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-2 mb-6 text-center text-sm text-cocoa lg:text-base">{subtitle}</p>
              )}
              {children}
            </div>
          </div>

          <div className="relative shrink-0">
            <Wave position="bottom" className="h-16 lg:h-20" />
            <CartIcon className="absolute right-5 bottom-2 size-10 text-gold-400 lg:size-12" />
          </div>
        </main>
      </div>
    </div>
  );
}
