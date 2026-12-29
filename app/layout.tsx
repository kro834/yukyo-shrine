import type { Metadata, Viewport } from 'next';
import './globals.css';
import './hud.css';
import './map.css';
import './touch.css';
import './screens.css';
import {assetPath} from './asset-path';
export const metadata: Metadata = {
  metadataBase: new URL('https://kro834.github.io/yukyo-shrine/'),
  title: '幽境 — 祭殿回廊',
  manifest: assetPath('/manifest.webmanifest'),
  icons: {
    icon: assetPath('/favicon.svg'),
    apple: [{url:assetPath('/icons/yukyo-apple-v62.png'),sizes:'180x180',type:'image/png'}],
  },
  appleWebApp: {capable:true,title:'幽境',statusBarStyle:'black-translucent'},
  other: {'apple-mobile-web-app-capable':'yes'},
  description: '無音の影が巡る、夜の回廊。灯りをともし、勾玉を集めて、門をひらく。キーボードとマウス、コントローラー、タッチで遊べます。',
};
export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#060a13'};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  // Letters and little pictures are asked for with the page, not when the first style sheet that names them has been read.
  return <html lang="ja"><head>
    {['yukyo-mincho-v67','yukyo-ui-v67'].map(name=><link key={name} rel="preload" as="font" type="font/woff2" href={assetPath('/fonts/'+name+'.woff2')} crossOrigin="anonymous"/>)}
    <link rel="preload" as="image" type="image/webp" href={assetPath('/ui/relics.webp')}/>
  </head><body>{children}</body></html>;
}
