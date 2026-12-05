import { read } from "@/lib/db";
import type { Vendor } from "@/lib/types";
import { AdminHeader } from "@/components/admin";
import { Icon } from "@/components/Icon";
import { CATEGORY_PHOTO } from "@/lib/vendors";
import { PhotoField } from "../PhotoField";
import { deleteVendor, saveVendor } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export default async function Prestataires() {
  const { vendors } = await read();
  return (
    <>
      <AdminHeader title="Prestataires" sub="Ce que vous enregistrez ici s'affiche aussitôt sur la page Village des Saveurs." />
      <div className="grid gap-6">
        {vendors.map((v) => (
          <VendorForm key={v.id} vendor={v} />
        ))}
        <details className="group panel">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-6 text-champagne [&::-webkit-details-marker]:hidden">
            <Icon name="plus" size={18} className="transition-transform group-open:rotate-45" /> Ajouter un prestataire
          </summary>
          <div className="border-t border-line p-6">
            <VendorForm />
          </div>
        </details>
      </div>
    </>
  );
}

function VendorForm({ vendor }: { vendor?: Vendor }) {
  const k = vendor?.id ?? "new";
  const body = (
    <form action={saveVendor} className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <input type="hidden" name="id" value={vendor?.id ?? ""} />
      <PhotoField
        key={vendor?.image ?? "new"}
        current={vendor?.image}
        fallback={CATEGORY_PHOTO[vendor?.category ?? "traiteur"]}
        fallbackNote="Photo par défaut de la catégorie"
      />
      <div className="grid content-start gap-5">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="field">
            <label htmlFor={`name-${k}`}>Nom</label>
            <input id={`name-${k}`} name="name" required defaultValue={vendor?.name} className="input" />
          </div>
          <div className="field">
            <label htmlFor={`cat-${k}`}>Catégorie</label>
            <select id={`cat-${k}`} name="category" defaultValue={vendor?.category ?? "traiteur"} className="input">
              <option value="traiteur">Traiteur</option>
              <option value="cafeteria">Cafétéria</option>
              <option value="cocktails">Bar à cocktails</option>
              <option value="autre">Autre</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor={`desc-${k}`}>Présentation</label>
          <textarea id={`desc-${k}`} name="description" rows={2} defaultValue={vendor?.description} className="input" />
        </div>
        <div className="field">
          <label htmlFor={`offer-${k}`}>Ce qui est proposé, une ligne par produit</label>
          <textarea id={`offer-${k}`} name="offer" rows={3} defaultValue={vendor?.offer.join("\n")} className="input" />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary">{vendor ? "Enregistrer" : "Ajouter"}</button>
          {vendor && (
            <button formAction={deleteVendor} formNoValidate className="btn btn-ghost !text-danger">
              Supprimer
            </button>
          )}
        </div>
      </div>
    </form>
  );
  return vendor ? <div className="panel p-6">{body}</div> : body;
}
