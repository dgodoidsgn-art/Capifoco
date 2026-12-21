// Mostrador do Galaxy Watch no Watch Face Format (só XML, sem código: leve na bateria)
plugins {
    id("com.android.application")
}

android {
    namespace = "app.capifoco.mostrador"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.capifoco.mostrador"
        minSdk = 34
        targetSdk = 34
        versionCode = 3
        versionName = "1.2"
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}
