apply(plugin = "com.android.application")

// The page the app opens. Another install: gradle assembleRelease -PappUrl=https://erp.example.com/punch
val appUrl = (project.findProperty("appUrl") as String?) ?: "https://trial.codelixitsolutions.com/punch"

configure<com.android.build.api.dsl.ApplicationExtension> {
    namespace = "com.codelix.attendance"
    compileSdk = 34
    defaultConfig {
        applicationId = "com.codelix.attendance"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
        buildConfigField("String", "APP_URL", "\"$appUrl\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        release {
            isMinifyEnabled = false
            // Signed with this PC's debug key: fine for handing the APK over directly; a Play Store
            // release needs its own keystore.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
