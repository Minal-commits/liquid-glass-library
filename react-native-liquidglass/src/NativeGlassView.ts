import { getHostComponent, type HybridRef } from 'react-native-nitro-modules'
import GlassViewConfig from '../nitrogen/generated/shared/json/GlassViewConfig.json'
import type { GlassViewMethods, GlassViewProps } from './specs/GlassView.nitro'

/** The native glass surface (Nitro view). Use <Glass> instead: it lays this out behind its children. */
export const NativeGlassView = getHostComponent<GlassViewProps, GlassViewMethods>('GlassView', () => GlassViewConfig)

/** The native object behind a <NativeGlassView>, from its `hybridRef`. */
export type GlassViewRef = HybridRef<GlassViewProps, GlassViewMethods>
