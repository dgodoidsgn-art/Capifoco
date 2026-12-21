plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.parcelize")
}

// Kit do Samsung Health (nota do sono): se o arquivo samsung-health-data-api-*.aar estiver em app/libs,
// o app usa; se não estiver, compila do mesmo jeito, só sem a nota do sono do Galaxy.
val samsungAar: File? = file("libs").listFiles()
    ?.firstOrNull { it.name.startsWith("samsung-health-data") && it.name.endsWith(".aar") }

android {
    namespace = "app.capifoco.phone"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.capifoco.phone"
        minSdk = 29
        targetSdk = 35
        // no GitHub, cada versão nova sobe o número sozinha (-PcapiCode / -PcapiName)
        versionCode = (project.findProperty("capiCode") as String?)?.toIntOrNull() ?: 8
        versionName = (project.findProperty("capiName") as String?) ?: "2.6"
    }

    // assinatura fixa: toda versão nova instala por cima da anterior, sem perder nada
    signingConfigs {
        create("capi") {
            storeFile = rootProject.file("capifoco-release.jks")
            storeType = "pkcs12"
            storePassword = "capifoco-apk"
            keyAlias = "capifoco"
            keyPassword = "capifoco-apk"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("capi")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    sourceSets["main"].java.srcDir(if (samsungAar != null) "src/samsung/java" else "src/nosamsung/java")
    defaultConfig.buildConfigField("boolean", "SAMSUNG_SDK", (samsungAar != null).toString())
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    // Health Connect: lê o que o Samsung Health, o Garmin Connect e o celular gravam
    implementation("androidx.health.connect:connect-client:1.1.0")
    // sincroniza sozinho de hora em hora, mesmo com o app fechado
    implementation("androidx.work:work-runtime-ktx:2.9.1")
    if (samsungAar != null) {
        implementation(files(samsungAar))
        implementation("com.google.code.gson:gson:2.13.2")
    }
}
