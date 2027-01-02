package com.margelo.nitro.seekmate

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfoProvider

class SeekMateNativePackage : BaseReactPackage() {
    override fun getModule(name: String, reactContext: ReactApplicationContext) = null
    override fun getReactModuleInfoProvider() = ReactModuleInfoProvider { emptyMap() }

    companion object {
        init { SeekMateNativeOnLoad.initializeNative() }
    }
}
