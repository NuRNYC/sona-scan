import { useEffect, useRef } from 'react'
import L from 'leaflet'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

const icon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
})

export default function MapPin({ lat, lng }) {
  const box = useRef(null)
  const hasPoint = lat != null && lng != null && lat !== '' && lng !== ''

  useEffect(() => {
    if (!hasPoint || !box.current) return
    const map = L.map(box.current, { scrollWheelZoom: false }).setView([lat, lng], 16)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)
    L.marker([lat, lng], { icon }).addTo(map)
    return () => map.remove()
  }, [hasPoint, lat, lng])

  if (!hasPoint) return null
  return <div className="map" ref={box} />
}
