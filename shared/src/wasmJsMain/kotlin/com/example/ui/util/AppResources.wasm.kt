package com.example.ui.util

import androidx.compose.runtime.Composable
import org.jetbrains.compose.resources.PluralStringResource
import org.jetbrains.compose.resources.StringResource
import org.jetbrains.compose.resources.pluralStringResource
import org.jetbrains.compose.resources.stringResource

// Compose fills in %1$s but leaves Android's "%%" as two signs ("50%% OFF"), so the text is formatted as Android does.
@Composable
actual fun appString(resource: StringResource, vararg formatArgs: Any): String =
    formatAndroidTemplate(stringResource(resource), formatArgs)

@Composable
actual fun appPlural(resource: PluralStringResource, quantity: Int, vararg formatArgs: Any): String =
    pluralStringResource(resource, quantity, *formatArgs)
