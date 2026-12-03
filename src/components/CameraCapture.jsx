import React, { useRef, useState, useEffect } from "react"
import { Camera, X } from "lucide-react"
import { usePanel } from "../context/PanelContext"
export default function CameraCapture() {
  const { setPhoto, setError } = usePanel(),
    video = useRef(null),
    stream = useRef(null),
    [active, setActive] = useState(false),
    [ready, setReady] = useState(false)
  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    setActive(false)
    setReady(false)
  }
  useEffect(
    () => () => stream.current?.getTracks().forEach((t) => t.stop()),
    [],
  )
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia)
      return setError(
        "La cámara necesita localhost o HTTPS. También puedes subir una foto.",
      )
    setError("")
    setActive(true)
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      })
      stream.current = media
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = media
          video.current.play().catch(() => {})
          setReady(true)
        } else media.getTracks().forEach((t) => t.stop())
      })
    } catch {
      stop()
      setError("No se pudo abrir la cámara. Revisa el permiso o sube una foto.")
    }
  }
  function capture() {
    const v = video.current
    if (!v?.videoWidth) return
    const canvas = document.createElement("canvas"),
      ratio = Math.min(1, 640 / v.videoWidth)
    canvas.width = v.videoWidth * ratio
    canvas.height = v.videoHeight * ratio
    canvas.getContext("2d").drawImage(v, 0, 0, canvas.width, canvas.height)
    setPhoto(canvas.toDataURL("image/jpeg", 0.8))
    stop()
  }
  return (
    <>
      <button type="button" onClick={start}>
        <Camera size={17} /> Abrir cámara
      </button>
      {active && (
        <div className="camera-capture">
          <video ref={video} playsInline muted autoPlay />
          <div className="actions">
            <button
              type="button"
              disabled={!ready}
              className="primary"
              onClick={capture}
            >
              Tomar fotografía
            </button>
            <button type="button" onClick={stop}>
              Cerrar cámara
            </button>
          </div>
        </div>
      )}
    </>
  )
}
