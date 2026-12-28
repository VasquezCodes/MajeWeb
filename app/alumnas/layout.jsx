import styles from './aula.module.css';

export const metadata = {
  title: { absolute: 'Mi aula · Maje Nails Academy' },
  description: 'Acceso a tus programas, guías y conversaciones con Maje.',
  robots: { index: false, follow: false },
};

export default function AlumnasLayout({ children }) {
  return <div className={styles.aula}>{children}</div>;
}
