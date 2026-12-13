import './globals.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'SlotFlow | Randevu ve İptal Yönetimi',description:'Küçük işletmeler için online randevu, bekleme listesi ve otomatik iptal yönetimi. Eğitim projesi.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="tr"><body>{children}</body></html>}
