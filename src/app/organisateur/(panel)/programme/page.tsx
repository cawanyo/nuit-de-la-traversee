import { read } from "@/lib/db";
import { AdminHeader } from "@/components/admin";
import { RepeatRows } from "../RepeatRows";
import { saveProgramme } from "../../actions";

// Reads live event data on each request; a short wait on navigation is expected.
export const instant = false;

export default async function ProgrammeAdmin() {
  const { programme } = await read();
  return (
    <>
      <AdminHeader
        title="Programme"
        sub="Les moments sont triés par heure à l'enregistrement, de la soirée jusqu'au petit matin. « Minuit » les met en avant sur le site."
      />
      <form action={saveProgramme} className="grid gap-6">
        <RepeatRows
          addLabel="Ajouter un moment"
          rows={programme.map((p) => ({ id: p.id, time: p.time, title: p.title, description: p.description, highlight: p.highlight }))}
          fields={[
            { name: "time", label: "Heure", type: "time", width: "8rem" },
            { name: "title", label: "Titre", width: "1fr" },
            { name: "description", label: "Description", width: "2fr" },
            { name: "highlight", label: "Minuit", type: "check", width: "auto" },
          ]}
        />
        <button className="btn btn-primary w-fit">Enregistrer le programme</button>
      </form>
    </>
  );
}
