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

  // Gọt dũa và chuẩn hóa URL đầu vào giống logic cũ của Tùng
  const getEnhancedUrl = (baseUrl: string) => {
    if (!baseUrl) return '';
    let finalUrl = baseUrl;
    
    if (!finalUrl.startsWith('http') && !finalUrl.startsWith('//')) {
      finalUrl = 'https:' + finalUrl;
    }
    
    return finalUrl;
  };

  const finalUrl = getEnhancedUrl(url);
  
  // Tự động nhận diện xem link phim nhập vào có phải luồng băm HLS (.m3u8) không
  const isHlsStream = finalUrl.includes('.m3u8');

  // Tự động nạp thư viện giải mã luồng HLS cho các trình duyệt không hỗ trợ gốc (Chrome, Edge, Firefox...)
  useEffect(() => {
    if (!isHlsStream) return;

    // Nếu trình duyệt hỗ trợ chạy m3u8 gốc (như Safari trên iPhone/Macbook) thì không cần nạp thư viện ngoài
    if (videoRef.current && videoRef.current.canPlayType('application/vnd.apple.mpegurl')) {
      setHlsReady(true);
      return;
    }

    // Nếu thư viện Hls đã được nạp trước đó rồi thì bỏ qua
    if ((window as any).Hls) {
      setHlsReady(true);
      return;
    }

    // Tự động nhúng script giải mã luồng từ CDN (Tùng không cần mất công chạy npm install)
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.8/dist/hls.min.js';
    script.async = true;
    script.onload = () => setHlsReady(true);
    document.body.appendChild(script);

    return () => {
      // Dọn dẹp luồng khi chuyển tập phim
    };
  }, [isHlsStream, finalUrl]);

  // Khởi tạo trình phát và gán luồng phim m3u8 vào thẻ video
  useEffect(() => {
    if (!isHlsStream || !hlsReady || !videoRef.current) return;

    const video = videoRef.current;

    // Xử lý riêng cho Safari (iPhone/iPad/Mac) - Chạy luồng trực tiếp không cần thư viện bọc ngoài
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = finalUrl;
      return;
    }

    // Xử lý cho Chrome, Android, Windows sử dụng thư viện Hls.js tối ưu phản hồi nhanh
    const Hls = (window as any).Hls;
    if (Hls && Hls.isSupported()) {
      const hls = new Hls({
        maxMaxBufferLength: 30, // Giới hạn bộ nhớ đệm giúp phim load mượt, ít tốn ram máy người xem
        enableWorker: true,    // Chạy ngầm đa luồng để tối ưu hiệu năng băm nhỏ dữ liệu
      });
      hls.loadSource(finalUrl);
      hls.attachMedia(video);

      return () => {
        hls.destroy();
      };
    }
  }, [isHlsStream, hlsReady, finalUrl]);

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center">
      {isHlsStream ? (
        /* Trình phát Video HTML5 xịn sò dành riêng cho nguồn phim m3u8 tự chủ của Tùng */
        <video
          ref={videoRef}
          controls
          playsInline
          className="w-full h-full object-contain"
        />
      ) : (
        /* Trả về Player Iframe gốc của bạn nếu dán các link nhúng phim cũ */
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
