// src/components/FocusableButton.tsx
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, type View } from 'react-native';
import { px } from '../theme/layout';
import { colors } from '../theme/colors';

type Props = {
    label: string;
    onPress: () => void;
    testID?: string;
    variant?: 'primary' | 'secondary';
    hasTVPreferredFocus?: boolean; // only works on first mount (Vega)
    onFocus?: () => void;
    /** So a screen can move focus here. */
    buttonRef?: React.Ref<View> | undefined;
};

export function FocusableButton({
    label,
    onPress,
    testID,
    variant = 'secondary',
    hasTVPreferredFocus = false,
    onFocus,
    buttonRef,
}: Props) {
    const [focused, setFocused] = useState(false);
    const primary = variant === 'primary';

    return (
        <Pressable
            ref={buttonRef}
            testID={testID}
            accessibilityHint="TODO"
            role="button"
            aria-label={label}
            hasTVPreferredFocus={hasTVPreferredFocus}
            onPress={onPress}
            onFocus={() => {
                setFocused(true);
                onFocus?.();
            }}
            onBlur={() => setFocused(false)}
            style={[
                styles.button,
                primary && styles.primary,
                focused && styles.focused,
            ]}
        >
            <Text style={[styles.label, primary && styles.labelPrimary, focused && styles.labelFocused]}>{label}</Text>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        minWidth: px(200),
        paddingHorizontal: px(32),
        paddingVertical: px(14),
        borderRadius: px(8),
        borderWidth: px(3),
        borderColor: '#ffffff',
        alignItems: 'center',
    },
    primary: {
        backgroundColor: colors.accent,
        borderColor: colors.accent,
    },
    focused: {
        backgroundColor: '#ffffff',
        borderColor: '#ffffff',
        transform: [{ scale: 1.05 }],
    },
    label: {
        color: '#ffffff',
        fontSize: px(26),
        fontWeight: '600',
    },
    // Dark text on the orange: white on orange is hard to read.
    labelPrimary: {
        color: colors.onAccent,
    },
    labelFocused: {
        color: '#0b0b0f',
    },
});