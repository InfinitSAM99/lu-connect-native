const { withProjectBuildGradle } = require('expo/config-plugins');

module.exports = function withFixNotificationSounds(config) {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language === 'groovy') {
      // Add a subprojects override to force mavenCentral and ignore jcenter
      config.modResults.contents = config.modResults.contents.replace(
        /allprojects\s*\{[\s\S]*?\}/,
        (match) => {
          return `${match}\n\nsubprojects {\n    afterEvaluate { project ->\n        if (project.hasProperty('android')) {\n            project.repositories {\n                mavenCentral()\n                google()\n            }\n        }\n    }\n}`;
        }
      );
    }
    return config;
  });
};
