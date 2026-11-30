import { NextResponse, type NextRequest } from "next/server";

/**
 * Paylaşım hedefi normalde service worker'da karşılanır. İstek sunucuya ulaştıysa
 * (service worker henüz yüklenmemiş) kullanıcı dosyayı elle seçsin diye yüklemeye yönlenir.
 */
export function POST(request: NextRequest) {
  return NextResponse.redirect(new URL("/import?paylasim=hata", request.url), 303);
}
