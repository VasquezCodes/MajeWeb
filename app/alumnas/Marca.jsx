import Link from 'next/link';
import s from './aula.module.css';

export default function Marca({ href = '/alumnas' }) {
  return (
    <Link href={href} className={s.marca} aria-label="Maje Nails Academy">
      <span>Maje</span>
      <small>Nails Academy</small>
    </Link>
  );
}
