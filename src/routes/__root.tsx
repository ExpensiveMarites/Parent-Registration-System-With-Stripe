import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import { AuthProvider } from '@/lib/AuthProvider'

import appCss from '../styles.css?url'
import logo from '@/image/logo.png'
import { Compass } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'

const THEME_INIT_SCRIPT = `(function(){try{var stored=window.localStorage.getItem('theme');var mode=(stored==='light'||stored==='dark'||stored==='auto')?stored:'auto';var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=mode==='auto'?(prefersDark?'dark':'light'):mode;var root=document.documentElement;root.classList.remove('light','dark');root.classList.add(resolved);if(mode==='auto'){root.removeAttribute('data-theme')}else{root.setAttribute('data-theme',mode)}root.style.colorScheme=resolved;}catch(e){}})();`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'AfterSchool Parent Portal',
      },
      {
        name: 'description',
        content:
          'Browse after-school classes, register your children and pay securely online.',
      },
      { name: 'theme-color', content: '#0f4f33' },
    ],
    links: [
      { rel: 'icon', type: 'image/png', href: logo },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&display=swap',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFoundPage,
})

function NotFoundPage() {
  return (
    <main className="bg-mesh flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md animate-in text-center">
        <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
          <Compass className="h-7 w-7" />
        </span>
        <p className="text-sm font-semibold text-brand-700">Error 404</p>
        <h1 className="mt-2 text-3xl font-extrabold text-ink">
          We couldn't find that page
        </h1>
        <p className="mt-3 text-slate-500">
          The page you're looking for doesn't exist or may have moved.
        </p>
        <ButtonLink to="/dashboard" className="mt-8">
          Back to dashboard
        </ButtonLink>
      </div>
    </main>
  )
}

// function RootDocument({ children }: { children: React.ReactNode }) {
//   return (
//     <html lang="en" suppressHydrationWarning>
//       <head>
//         <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
//         <HeadContent />
//       </head>
//       <body className="font-sans antialiased [overflow-wrap:anywhere]">
//         {children}
//         <TanStackDevtools
//           config={{
//             position: 'bottom-right',
//           }}
//           plugins={[
//             {
//               name: 'Tanstack Router',
//               render: <TanStackRouterDevtoolsPanel />,
//             },
//           ]}
//         />
//         <Scripts />
//       </body>
//     </html>
//   )
// }

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="font-sans antialiased [overflow-wrap:anywhere] selection:bg-[rgba(79,184,178,0.24)]">
        <AuthProvider>{children}</AuthProvider>
        {/* <TanStackDevtools
          config={{ position: 'bottom-right' }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        /> */}
        <Scripts />
      </body>
    </html>
  )
}
