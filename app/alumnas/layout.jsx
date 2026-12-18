export const metadata = {
  title: 'Área de alumnas',
  robots: { index: false, follow: false },
};

export default function AlumnasLayout({ children }) {
  return <div className="min-h-screen bg-white text-black font-sans">{children}</div>;
}
