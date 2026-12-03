import { redirect } from "next/navigation";

// A página inicial da área logada é a lista de estudantes.
export default function Inicio() {
  redirect("/estudantes");
}
