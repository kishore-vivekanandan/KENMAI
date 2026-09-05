import { getVattams } from "@/features/admin/vattams/vattamActions";
import { VattamManagement } from "@/features/admin/vattams";

export default async function VattamsPage() {
  const vattams = await getVattams();

  return (
    <div style={{ paddingTop: "1.5rem" }}>
      <VattamManagement initialVattams={vattams} />
    </div>
  );
}
