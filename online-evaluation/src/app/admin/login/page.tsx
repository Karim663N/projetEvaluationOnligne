import { redirect } from 'next/navigation';

// Espace administrateur retire : seuls les espaces enseignant et etudiant sont proposes.
export default function AdminLogin() {
  redirect('/login');
}
