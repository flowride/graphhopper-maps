import { Feature, Map } from 'ol'
import type { FeatureLike } from 'ol/Feature'
import { useEffect } from 'react'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import { Stroke, Style } from 'ol/style'
import { fromLonLat } from 'ol/proj'
import LineString from 'ol/geom/LineString'
import * as config from 'config'

const trafficLayerKey = 'trafficLayer'

function getDatafeedRoadsUrl(): string {
    const base = new URL(config.routingApi)
    return `${base.origin}/datafeed/roads`
}

interface DatafeedFeature {
    type: 'Feature'
    geometry: { type: 'LineString'; coordinates: number[][] }
    properties?: { value?: number; relative_speed?: number; color?: string }
}

interface DatafeedGeoJSON {
    type: 'FeatureCollection'
    features: DatafeedFeature[]
}

export default function useTrafficLayer(map: Map, trafficLayerEnabled: boolean) {
    useEffect(() => {
        if (!trafficLayerEnabled) {
            map.getLayers()
                .getArray()
                .filter(l => l.get(trafficLayerKey))
                .forEach(l => map.removeLayer(l))
            return
        }

        const vectorSource = new VectorSource()
        const layer = new VectorLayer({
            source: vectorSource,
            style: (feature: FeatureLike) => {
                const color = feature.get('color') as string | undefined
                if (!color) return undefined
                return new Style({
                    stroke: new Stroke({
                        color: color,
                        width: 5,
                    }),
                })
            },
            zIndex: 1.5,
            opacity: 0.85,
        })
        layer.set(trafficLayerKey, true)
        map.addLayer(layer)

        const url = getDatafeedRoadsUrl()
        fetch(url)
            .then(res => (res.ok ? res.json() : Promise.reject(new Error(res.statusText))))
            .then((data: DatafeedGeoJSON) => {
                if (!data.features || !Array.isArray(data.features)) return
                data.features.forEach((f: DatafeedFeature) => {
                    if (f.geometry?.type !== 'LineString' || !f.geometry.coordinates?.length) return
                    const feature = new Feature({
                        geometry: new LineString(
                            f.geometry.coordinates.map(c => fromLonLat([c[0], c[1]])),
                        ),
                        color: (f.properties && f.properties.color) || '#888',
                    })
                    vectorSource.addFeature(feature)
                })
            })
            .catch(() => {
                // Server may not expose /datafeed/roads; layer stays empty
            })

        const interval = setInterval(() => {
            fetch(url)
                .then(res => (res.ok ? res.json() : Promise.reject(new Error(res.statusText))))
                .then((data: DatafeedGeoJSON) => {
                    vectorSource.clear()
                    if (!data.features || !Array.isArray(data.features)) return
                    data.features.forEach((f: DatafeedFeature) => {
                        if (f.geometry?.type !== 'LineString' || !f.geometry.coordinates?.length)
                            return
                        const feature = new Feature({
                            geometry: new LineString(
                                f.geometry.coordinates.map(c => fromLonLat([c[0], c[1]])),
                            ),
                            color: (f.properties && f.properties.color) || '#888',
                        })
                        vectorSource.addFeature(feature)
                    })
                })
                .catch(() => {})
        }, 60_000)

        return () => {
            clearInterval(interval)
            map.getLayers()
                .getArray()
                .filter(l => l.get(trafficLayerKey))
                .forEach(l => map.removeLayer(l))
        }
    }, [map, trafficLayerEnabled])
}
