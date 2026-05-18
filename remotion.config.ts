import { Config } from '@remotion/cli/config'

Config.setEntryPoint('./src/remotion/Root.tsx')

Config.overrideWebpackConfig((config) => {
  return {
    ...config,
    resolve: {
      ...config.resolve,
      extensionAlias: {
        '.js': ['.tsx', '.ts', '.js'],
      },
    },
  }
})
