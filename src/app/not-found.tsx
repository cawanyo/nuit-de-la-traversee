import Link from "next/link";
import { Icon } from "@/components/Icon";

export default function NotFound() {
  return (
    <main id="contenu" className="grid min-h-dvh place-items-center px-5 pt-[var(--header-h)]">
      <div className="grid max-w-xl justify-items-center gap-6 text-center">
        <p className="display num text-[clamp(6rem,20vw,11rem)] leading-none text-champagne/80">00:00</p>
        <h1 className="display text-5xl text-cream">Cette page n&apos;existe pas</h1>
        <p className="text-sand">Le lien est peut-être ancien. Tout le reste de la soirée est encore là.</p>
        <Link href="/" className="btn btn-primary">
          Retour à l&apos;accueil <Icon name="arrow" size={16} />
        </Link>
      </div>
    </main>
  );
}
