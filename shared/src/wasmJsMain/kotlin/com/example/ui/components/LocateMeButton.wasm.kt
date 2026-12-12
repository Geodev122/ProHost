package com.example.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp

/** Web console: today's button. */
@Composable
actual fun LocateMeButton(
    onLocate: () -> Unit,
    busy: Boolean,
    containerColor: Color,
    contentColor: Color,
    diameter: Dp,
    modifier: Modifier,
    fallback: @Composable (Modifier) -> Unit,
) = fallback(modifier)
