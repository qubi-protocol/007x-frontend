export default {
  devIndicators: false, poweredByHeader: false,
  env: {
    NEXT_PUBLIC_007X_REVISION: process.env.VERCEL_GIT_COMMIT_SHA || process.env.RELEASE_COMMIT || 'development',
  },
}
