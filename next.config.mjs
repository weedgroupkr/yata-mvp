// Vercel serves this build behind the KOMPASS /yata route. Keep local and
// isolated contract tests at / unless they explicitly exercise the mount.
const basePath = process.env.YATA_BASE_PATH ?? (process.env.VERCEL === '1' ? '/yata' : '')
if (basePath !== '' && basePath !== '/yata') throw new Error('Unexpected YATA_BASE_PATH')

/** @type {import('next').NextConfig} */
const config = {
  basePath,
  env: { NEXT_PUBLIC_YATA_BASE_PATH: basePath },
  async redirects() {
    if (!basePath) return []
    // Old bookmarks and preview links should keep working on the origin too.
    return [
      { source: '/', destination: basePath, basePath: false, permanent: false },
      {
        source: '/:path((?!yata(?:/|$)|_next(?:/|$)).+)',
        destination: basePath + '/:path',
        basePath: false,
        permanent: false,
      },
    ]
  },
}

export default config
