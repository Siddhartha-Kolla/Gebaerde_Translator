const { getDefaultConfig } = require('expo/metro-config');
const { withNativewind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// TEMPORARY preview switch (taking web screenshots). Restored afterwards.
module.exports = process.env.PREVIEW_NO_CSS ? config : withNativewind(config, { inlineRem: 16 });
