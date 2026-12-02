const { withDangerousMod, withMainApplication } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const getRingtoneKotlin = (pkg) => `package ${pkg}

import android.database.Cursor
import android.media.RingtoneManager
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.facebook.react.bridge.NativeModule

class LuConnectRingtoneModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "LuConnectRingtone"

    @ReactMethod
    fun getNotifications(type: String, promise: Promise) {
        try {
            val manager = RingtoneManager(reactApplicationContext)
            val typeInt = when (type) {
                "ringtone" -> RingtoneManager.TYPE_RINGTONE
                "notification" -> RingtoneManager.TYPE_NOTIFICATION
                "alarm" -> RingtoneManager.TYPE_ALARM
                else -> RingtoneManager.TYPE_NOTIFICATION
            }
            manager.setType(typeInt)
            val cursor: Cursor? = manager.cursor
            val sounds: WritableArray = Arguments.createArray()

            if (cursor != null) {
                while (cursor.moveToNext()) {
                    val title = cursor.getString(RingtoneManager.TITLE_COLUMN_INDEX)
                    val uri = cursor.getString(RingtoneManager.URI_COLUMN_INDEX)
                    val id = cursor.getString(RingtoneManager.ID_COLUMN_INDEX)
                    val sound: WritableMap = Arguments.createMap()
                    sound.putString("title", title)
                    sound.putString("uri", "$uri/$id")
                    sound.putString("soundID", id)
                    sound.putString("url", "$uri/$id")
                    sounds.pushMap(sound)
                }
                cursor.close()
            }
            promise.resolve(sounds)
        } catch (e: Exception) {
            promise.reject("ERR_RINGTONE", e)
        }
    }

    @ReactMethod
    fun playSound(uriString: String, promise: Promise) {
        try {
            val uri = Uri.parse(uriString)
            val ringtone = RingtoneManager.getRingtone(reactApplicationContext, uri)
            ringtone.play()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_PLAY", e)
        }
    }
}

class LuConnectRingtonePackage : com.facebook.react.BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
        if (name == "LuConnectRingtone") LuConnectRingtoneModule(reactContext) else null

    override fun getReactModuleInfoProvider(): ReactModuleInfoProvider = ReactModuleInfoProvider {
        mapOf(
            "LuConnectRingtone" to ReactModuleInfo(
                "LuConnectRingtone",
                "LuConnectRingtone",
                false, false, false, false
            )
        )
    }
}
`;

module.exports = function withRingtoneManager(config) {
  config = withDangerousMod(config, [
    "android",
    (cfg) => {
      const root = cfg.modRequest.platformProjectRoot;
      const pkg = (cfg.android && cfg.android.package) || "com.infinitsam.luconnectnative";
      const pkgDir = path.join(root, "app/src/main/java", ...pkg.split("."));
      
      fs.mkdirSync(pkgDir, { recursive: true });
      fs.writeFileSync(path.join(pkgDir, "LuConnectRingtoneModule.kt"), getRingtoneKotlin(pkg));

      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes("LuConnectRingtonePackage()")) {
      src = src.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        "PackageList(this).packages.apply {\n              add(LuConnectRingtonePackage())"
      );
      cfg.modResults.contents = src;
    }
    return cfg;
  });

  return config;
};
