/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';

interface VideoPlayerProps {
  url: string;
}

export default function VideoPlayer({ url }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hlsReady, setHlsReady] = useState(false);

  // Chuẩn hóa URL cơ bản
  const getEnhancedUrl = (baseUrl: string) => {
    if (!baseUrl) return '';
    let finalUrl = baseUrl;
    if (!finalUrl.startsWith('http') && !finalUrl.startsWith('//')) {
      finalUrl = 'https:' + finalUrl;
    }
    return finalUrl;
  };

  const rawUrl = getEnhancedUrl(url);
  const isHlsStream = rawUrl.includes('.m3u8');
  const finalUrl = isHlsStream ? encodeURI(rawUrl) : rawUrl;

  // Nạp thư viện hls.js
  useEffect(() => {
    if (!isHlsStream) return;
    if (videoRef.current && videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      setHlsReady(true);
      return;
    }
    if ((window as any).Hls) {
      setHlsReady(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.8/dist/hls.min.js';
    script.async = true;
    script.onload = () => setHlsReady(true);
    document.body.appendChild(script);
  }, [isHlsStream]);

  // Khởi tạo trình phát và cài đặt cơ chế tự phục hồi lỗi (Error Recovery)
  useEffect(() => {
    if (!isHlsStream || !hlsReady || !videoRef.current) return;

    const video = videoRef.current;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = finalUrl;
      return;
    }

    const Hls = (window as any).Hls;
    if (Hls && Hls.isSupported()) {
      const hls = new Hls({
        maxMaxBufferLength: 60, // Tăng bộ nhớ đệm lên 60 giây để xem phim mượt hơn
        enableWorker: true,
        lowLatencyMode: false,  // Tắt độ trễ thấp để ưu tiên tải mượt cho phim dài
      });
      
      hls.loadSource(finalUrl);
      hls.attachMedia(video);

      // BỘ BẮT LỖI TỰ ĐỘNG PHỤC HỒI LUỒNG PHIM
      hls.on(Hls.Events.ERROR, function (_event: any, data: any) {
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              // Nếu rớt mạng hoặc Cloudflare nghẽn, tự động ra lệnh thử tải lại luồng dữ liệu ngầm
              console.warn('Gặp lỗi mạng, đang tự động kết nối lại luồng phim...');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              // Nếu vỡ hình hoặc lỗi giải mã phân đoạn, tự ép trình phát bỏ qua đoạn lỗi để chạy tiếp
              console.warn('Gặp lỗi xử lý video, đang khôi phục bộ đệm...');
              hls.recoverMediaError();
              break;
            default:
              // Nếu dính lỗi không thể cứu vãn, lúc này mới chấp nhận reset lại player
              console.error('Lỗi nghiêm trọng, đang khởi động lại trình phát...');
              hls.destroy();
              break;
          }
        }
      });

      return () => {
        hls.destroy();
      };
    }
  }, [isHlsStream, hlsReady, finalUrl]);

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center">
      {isHlsStream ? (
        <video
          ref={videoRef}
          controls
          playsInline
          className="w-full h-full object-contain"
        />
      ) : (
        <iframe
          key={finalUrl}
          src={finalUrl}
          className="absolute inset-0 w-full h-full"
          frameBorder="0"
          allowFullScreen
          allow="autoplay; encrypted-media"
          title="Movie Player"
          loading="lazy"
        />
      )}
    </div>
  );
}
