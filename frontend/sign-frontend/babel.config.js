module.exports = function (api) {
  api.cache(true);

  // Path aliases ("@/*") are resolved by Metro through tsconfig.json `paths`,
  // so no babel module-resolver is needed (it used to override "@" -> "./").
  return {
    presets: ['babel-preset-expo'],
  };
};
