import { StyleSheet } from 'react-native';
import { IconButton, type IconButtonProps } from '@/components/ui/IconButton';
import { theme } from '@/constants/theme';

/** Floating map/chrome control — surface, subtle elevation, 44pt target. */
export function FloatingControl(props: IconButtonProps) {
  return <IconButton {...props} variant="surface" style={[styles.control, props.style]} />;
}

const styles = StyleSheet.create({
  control: {
    ...theme.shadows.medium,
  },
});
