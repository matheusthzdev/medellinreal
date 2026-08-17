import { motion, AnimatePresence } from "motion/react";
import { ChevronRight, Wind, Battery, Droplets, X, ShoppingBag, MessageCircle, CheckCircle2, XCircle, Star, ShieldCheck, Camera, AlertTriangle, Clock, Package, Send, History, Landmark, Link2, Phone, PlayCircle, Truck } from "lucide-react";
import { cn, formatPhone, openWhatsApp, getFlavorWithEmoji, normalizeFlavorName } from "@/src/lib/utils";
import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { subscribeToProducts, isProductInStock, isFlavorInStock, Product } from "../services/productService";
import { createOrder, generateOrderId, subscribeToOrders, Order } from "../services/orderService";
import { Link } from "react-router-dom";
import { createWarrantyClaim, subscribeToCustomerClaims, getWarrantyEligibility, fileToBase64, WarrantyClaim, WarrantyReasonType } from "../services/warrantyService";
import { subscribeToBanners, Banner } from "../services/bannerService";
import { subscribeToGeneralStats } from "../services/settingsService";
import { PROMO_CONFIG } from "../config/promoConfig";

// ── Pod Slide Image Mapping ──────────────────────────────────────────
// Maps product name + flavor to the edited panoramic images in /pastas_pods/
const getPodSlideImage = (productName: string, flavor: string, isMobile?: boolean): string | null => {
  if (!flavor) return null;
  const name = productName.toUpperCase();
  // Strip emojis from flavor
  const fl = flavor.replace(/[\u{1F300}-\u{1FFFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim().toLowerCase();
  if (!fl) return null;

  // 1-IGNITE V400 ICE
  if (name.includes('V400')) {
    if (fl.includes('banana') && fl.includes('cherry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Banana Cherry/Banana_Cherry_202605142104.jpeg');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Blueberry/Troque_uvas_por_202604281037.jpeg');
    if ((fl === 'grape' || fl.includes('grape ice'))) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Grape/preciso_dessa_imagem_16_9!!!!_202605142104.jpeg');
    if (fl.includes('grape mix')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Grape Mix/Altere_frutas_para_Grape_Mix_202605142104.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Mint/preciso_da_imagem_9_16_202604281852.jpeg');
    if (fl.includes('peach')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Peach/altere_frutas_para_Peach_202605142104.jpeg');
    if (fl.includes('peach') && fl.includes('mango') && fl.includes('watermelon')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Peach Mango Watermelon/Peach_Mango_Watermelon_202605142104.jpeg');
    if (fl.includes('pineapple')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Pineapple/Pineapple_202605142104.jpeg');
    if (fl.includes('sakura')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Sakura Grape/Altere_frutas_para_Sakura_Grape_202605142104.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Strawberry/altere_frutas_para_Strawberry_202605142104.jpeg');
    if (fl.includes('strawberry') && fl.includes('kiwi')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Strawberry Kiwi/Strawberry_Kiwi_202605142104.jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Watermelon/altere_frutas_para_Watermelon_202605142104.jpeg');
    return null;
  }

  // 2-ELFBAR TE 30.000
  if (name.includes('TE') && name.includes('30')) {
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Blueberry Ice/preciso_dessa_imagem_9_16_202604281610 (1).jpeg');
    if (fl.includes('bubbaloo') && fl.includes('tutti')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Bubbaloo Tutti Frutti/altere_frutas_para_Bubbaloo_Tutt…_202605142009.jpeg');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/GREEN APPLE ICE/preciso_desse_pod_9_16_202604281856.jpeg');
    if (fl.includes('sour lush') || fl.includes('gami')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Sour Lush Gami/preciso_dessa_imagem_9_16_202604281654.jpeg');
    if (fl.includes('strawberry') && fl.includes('watermelon')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Strawberry Watermelon Ice/preciso_dessa_imagem_em_9_16_202604281619.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Winter Mint/preciso_dessa_imagem_9_16_202604281618.jpeg');
    return null;
  }

  // 3-ELFBAR TRIO 40.000
  if (name.includes('TRIO') && name.includes('40')) {
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Black Mint/BlackMint.jpeg');
    if (fl.includes('peach')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Peach Twist/deixe_mais_distante_202604281138.jpeg');
    if (fl.includes('pineapple')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Pineapple Lime/adicione_mais_fumaça,e_202604281139.jpeg');
    if (fl.includes('sakura')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Sakura Grape/adicione_bastante_fumaça_202604281133 (1).jpeg');
    if (fl.includes('sour apple')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Sour Apple Ice/9_16_202604281658.jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/WATERMELON ICE/preciso_da_imagem_9_16_202604281703 (1).jpeg');
    return null;
  }

  // 4-ELFBAR ICE KING 40.000
  if (name.includes('ICE') && name.includes('KING')) {
    if (fl.includes('cherry')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Cherry Strazz/frame1.png');
    if (fl.includes('double apple')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Double apple ice/preciso_da_imagem_9_16_202604281853.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Miami Mint/adicione_fumaça_verde_202604281246.jpeg');
    if (fl.includes('sour apple')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Sour Apple Ice/Altere_pod_e_202604281151.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/STRAWBERRY ICE/frame 2.png');
    return null;
  }

  // 5-ELFBAR GH 23.000
  if (name.includes('GH') && name.includes('23')) {
    if (fl.includes('grape')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Grape Ice/9-16.jpeg');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Green Apple Ice/green_apple_ice.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Miami Mint/preciso_da_imagem_9_16_202604281847.jpeg');
    if (fl.includes('peach') && fl.includes('mango') && fl.includes('watermelon')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/PEACH MANGO WATERMELON/preciso_da_imagem_9_16_202604281848.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/STRAWBERRY ICE/preciso_da_imagem_9_16_202604281848 (1).jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Watermelon Ice/preciso_da_imagem_9_16_202604281849.jpeg');
    return null;
  }

  // 6-IGNITE V300 ULTRA SLIM
  if (name.includes('V300')) {
    if (fl.includes('banana')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Banana Ice/preciso_dessa_imagem_em_16_9_202605141958_3.jpeg');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Blueberry Ice/preciso_dessa_imagem_em_16_9_202605141958.jpeg');
    if (fl.includes('grape')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Grape Ice/Altere_pod_do_centro_202605141958.jpeg');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Green Apple/Alterar_frutas_para_green_apple_202605141958.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Icy Mint/preciso_da_imagem_em_16_9_202605141958.jpeg');
    if (fl.includes('pineapple')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Pineapple Ice/altere_para_16_09_202605141958.jpeg');
    if (fl.includes('strawberry') && fl.includes('banana')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Strawberry Banana/Strawberry_Banana_16_09_202605142000.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Strawberry Ice/Strawberry_Ice_quero_agora_202605141958.jpeg');
    if (fl.includes('strawberry') && fl.includes('kiwi')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Strawberry Kiwi/preciso_dessa_imagem_em_16_9_202605141958_2.jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Watermelon Ice/altere_para_16_9_202605141958.jpeg');
    if (fl.includes('watermelon mix')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Watermelon Mix/preciso_dessa_imagem_16_9_202605141958.jpeg');
    return null;
  }

  // 7-IGNITE V155 ULTRA SLIM
  if (name.includes('V155')) {
    if (fl.includes('grape')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Grape Ice/Uva_e_gelo_202605142041.jpeg');
    if (fl.includes('strawberry') && fl.includes('banana')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Strawberry Banana/altere_frutas_Strawberry_Banana_pod_202605142041.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Strawberry Ice/Strawberry_Ice_202605142041.jpeg');
    if (fl.includes('strawberry') && fl.includes('kiwi')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Strawberry Kiwi/Strawberry_Kiwi_202605142041.jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Watermelon Ice/Watermelon_Ice_202605142041.jpeg');
    return null;
  }

  // 8-IGNITE V80 NEW
  if (name.includes('V80')) {
    if (fl.includes('apple mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/apple mint/pc.jpeg');
    if (fl.includes('banana')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/banana ice/pc.jpeg');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/blueberry ice/pc.jpeg');
    if (fl.includes('frozen grape')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen grape/pc.jpeg');
    if (fl.includes('frozen mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen mint/pc.jpeg');
    if (fl.includes('frozen strawberry')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen strawberry/pc.jpeg');
    if (fl.includes('frozen watermelon') || fl.includes('frozen watermellon')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen watermellon/pc.jpeg');
    if (fl.includes('grape ice')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/grape ice/pc.jpeg');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/green apple/pc.jpeg');
    if (fl.includes('icy mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/icy mint/pc.jpeg');
    if (fl.includes('mojito')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/mojito/pc.jpeg');
    if (fl.includes('strawberry kiwi')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/strawberry kiwi/pc.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/strawberry ice/pc.jpeg');
    return null;
  }

  // ELFBAR BC 15.000
  if (name.includes('BC') && (name.includes('15') || name.includes('10'))) {
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Blueberry Ice/preciso_dessa_imagem_9_16_202604281610 (2).jpeg');
    if (fl.includes('bubbaloo') && fl.includes('grape')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Bubbaloo Grape/preciso_em_9_16_2K_202604281818.jpeg');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Miami Mint/preciso_da_imagem_9_16_202604281705 (3).jpeg');
    if (fl.includes('peach') && fl.includes('mango') && fl.includes('watermelon')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Peach Mango Watermelon/preciso_da_imagem_9_16_202604281713 (1).jpeg');
    if (fl.includes('pine')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Pine Apple Ice/preciso_da_imagem_9_16_202604281701.jpeg');
    if (fl.includes('sakura')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Sakura Grape/preciso_desse_pod_9_16_202604281700.jpeg');
    if (fl.includes('sour apple')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Sour Apple Ice/preciso_dessa_imagem_9_16_202604281830.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Strawberry Ice/preciso_da_imagem_9_16_202604281846.jpeg');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Strawberry Ice Cream/preciso_dessa_imagem_9_16_202604281832 (1).jpeg');
    if (fl.includes('triple')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Triple Berry Ice/preciso_dessa_imagem_9_16_202604281610 (3).jpeg');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Watermelon Ice/preciso_dessa_imagem_9_16_2K_202604281845.jpeg');
    return null;
  }

  return null;
};

// Helper: find the first flavor with a pod slide image for a product
const getFirstPodImage = (product: Product, isMobile?: boolean): { image: string; flavor: string } | null => {
  const allFlavors = [
    ...product.flavors,
    ...Object.keys(product.flavorStock || {}).filter(f => (product.flavorStock?.[f] || 0) > 0)
  ];
  for (const f of allFlavors) {
    const img = getPodSlideImage(product.name, f, isMobile);
    if (img) return { image: img, flavor: f };
  }
  return null;
};

// Helper: map product + flavor directly to the exact animated.mp4 path on disk
const getPodSlideVideo = (productName: string, flavor: string): string | null => {
  if (!flavor) return null;
  const name = productName.toUpperCase();
  const fl = flavor.replace(/[\u{1F300}-\u{1FFFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim().toLowerCase();
  if (!fl) return null;

  // 1-IGNITE V400 ICE
  if (name.includes('V400')) {
    if (fl.includes('banana') && fl.includes('cherry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Banana Cherry/Animate_image_with_smoke_and_202605142106_2.mp4');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Blueberry/animated.mp4');
    if (fl.includes('grape mix')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Grape Mix/Animate_image_with_smoke_and_202605142106_7.mp4');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Mint/animated.mp4');
    if (fl.includes('peach')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Peach/Animate_image_with_smoke_and_202605142106_6.mp4');
    if (fl.includes('peach') && fl.includes('mango') && fl.includes('watermelon')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Peach Mango Watermelon/Animate_image_with_smoke_and_202605142107.mp4');
    if (fl.includes('pineapple')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Pineapple/Animate_image_with_smoke_and_202605142106_5.mp4');
    if (fl.includes('sakura')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Sakura Grape/Animate_image_with_smoke_and_202605142106_4.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Strawberry/Animate_image_with_smoke_and_202605142106_8.mp4');
    if (fl.includes('strawberry') && fl.includes('kiwi')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Strawberry Kiwi/Animate_image_with_smoke_and_202605142106_3.mp4');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/1-IGNITE V400 ICE/Watermelon/preciso_animar_essa_imagem,preciso_que_202605142106.mp4');
    return null;
  }

  // 2-ELFBAR TE 30.000
  if (name.includes('TE') && name.includes('30')) {
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Blueberry Ice/animated.mp4');
    if (fl.includes('bubbaloo') && fl.includes('tutti')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Bubbaloo Tutti Frutti/Animate_image_with_smoke_202605142010.mp4');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/GREEN APPLE ICE/animated.mp4');
    if (fl.includes('sour lush') || fl.includes('gami')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Sour Lush Gami/animated.mp4');
    if (fl.includes('strawberry') && fl.includes('watermelon')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Strawberry Watermelon Ice/animated.mp4');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/2-ELFBAR TE 30.000/Winter Mint/animated.mp4');
    return null;
  }

  // 3-ELFBAR TRIO 40.000
  if (name.includes('TRIO') && name.includes('40')) {
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Black Mint/animated.mp4');
    if (fl.includes('peach')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Peach Twist/animated.mp4');
    if (fl.includes('pineapple')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Pineapple Lime/Animated.mp4');
    if (fl.includes('sakura')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Sakura Grape/Animated.mp4');
    if (fl.includes('sour apple')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/Sour Apple Ice/animated.mp4');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/3-ELFBAR TRIO 40.000/WATERMELON ICE/Animated.mp4');
    return null;
  }

  // 4-ELFBAR ICE KING 40.000
  if (name.includes('ICE') && name.includes('KING')) {
    if (fl.includes('cherry')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Cherry Strazz/Animated.mp4');
    if (fl.includes('double apple')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Double apple ice/Animated.mp4');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Miami Mint/Animated.mp4');
    if (fl.includes('sour apple')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/Sour Apple Ice/Animated.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/4-ELFBAR ICE KING 40.000/STRAWBERRY ICE/Animated.mp4');
    return null;
  }

  // 5-ELFBAR GH 23.000
  if (name.includes('GH') && name.includes('23')) {
    if (fl.includes('grape')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Grape Ice/Animated.mp4');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Green Apple Ice/animated.mp4');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Miami Mint/Animated.mp4');
    if (fl.includes('peach') && fl.includes('mango') && fl.includes('watermelon')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/PEACH MANGO WATERMELON/animated.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/STRAWBERRY ICE/Animated.mp4');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/5-ELFBAR GH 23.000/Watermelon Ice/Animated.mp4');
    return null;
  }

  // 6-IGNITE V300 ULTRA SLIM
  if (name.includes('V300')) {
    if (fl.includes('banana')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Banana Ice/Animate_image_with_smoke_and_202605141954.mp4');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Blueberry Ice/Animate_image_smoke_fruits_move_202605141954_2.mp4');
    if (fl.includes('grape')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Grape Ice/Animate_image_with_smoke_and_202605141954_3.mp4');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Green Apple/Animate_image_smoke_fruits_move_202605141954_3.mp4');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Icy Mint/Animate_image_with_smoke_202605141954.mp4');
    if (fl.includes('pineapple')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Pineapple Ice/Animate_image_smoke_fruits_move_202605141954_5.mp4');
    if (fl.includes('strawberry') && fl.includes('banana')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Strawberry Banana/Animate_image_smoke_fruits_move_202605141954.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Strawberry Ice/Animate_image_with_smoke_and_202605141954_4.mp4');
    if (fl.includes('strawberry') && fl.includes('kiwi')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Strawberry Kiwi/Animate_image_smoke_fruits_move_202605141954_4.mp4');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Watermelon Ice/Animate_image_with_smoke_and_202605141954_2.mp4');
    if (fl.includes('watermelon mix')) return encodeURI('/pastas_pods/6-IGNITE V300 ULTRA SLIM/Watermelon Mix/Animate_image_smoke_fruits_explode_202605141954.mp4');
    return null;
  }

  // 7-IGNITE V155 ULTRA SLIM
  if (name.includes('V155')) {
    if (fl.includes('grape')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Grape Ice/Animate_image_with_smoke_and_202605142042_4.mp4');
    if (fl.includes('strawberry') && fl.includes('banana')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Strawberry Banana/Animate_image_with_smoke_and_202605142042.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Strawberry Ice/Animate_image_with_smoke_and_202605142042_5.mp4');
    if (fl.includes('strawberry') && fl.includes('kiwi')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Strawberry Kiwi/Animate_image_with_smoke_and_202605142042_3.mp4');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/7-IGNITE V155 ULTRA SLIM/Watermelon Ice/Animate_image_with_smoke_and_202605142042_2.mp4');
    return null;
  }

  // 8-IGNITE V80 NEW
  if (name.includes('V80')) {
    if (fl.includes('apple mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/apple mint/mobile.mp4');
    if (fl.includes('banana')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/banana ice/mobile.mp4');
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/blueberry ice/mobile.mp4');
    if (fl.includes('frozen grape')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen grape/mobile.mp4');
    if (fl.includes('frozen mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen mint/mobile.mp4');
    if (fl.includes('frozen strawberry')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen strawberry/mobile.mp4');
    if (fl.includes('frozen watermelon') || fl.includes('frozen watermellon')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/frozen watermellon/mobile.mp4');
    if (fl.includes('grape ice')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/grape ice/mobile.mp4');
    if (fl.includes('green apple')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/green apple/mobile.mp4');
    if (fl.includes('icy mint')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/icy mint/mobile.mp4');
    if (fl.includes('mojito')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/mojito/mobile.mp4');
    if (fl.includes('strawberry kiwi')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/strawberry kiwi/mobile.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/8-IGNITE V80 NEW/strawberry ice/mobile.mp4');
    return null;
  }

  // ELFBAR BC 15.000
  if (name.includes('BC') && (name.includes('15') || name.includes('10'))) {
    if (fl.includes('blueberry')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Blueberry Ice/animated.mp4');
    if (fl.includes('bubbaloo') && fl.includes('grape')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Bubbaloo Grape/animated.mp4');
    if (fl.includes('winter') || fl.includes('mint')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Miami Mint/Animated.mp4');
    if (fl.includes('peach') && fl.includes('mango') && fl.includes('watermelon')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Peach Mango Watermelon/Animated.mp4');
    if (fl.includes('pine')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Pine Apple Ice/Animated.mp4');
    if (fl.includes('sakura')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Sakura Grape/Animated.mp4');
    if (fl.includes('sour apple')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Sour Apple Ice/Animated.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Strawberry Ice/Animated.mp4');
    if (fl.includes('strawberry')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Strawberry Ice Cream/Animated.mp4');
    if (fl.includes('triple')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Triple Berry Ice/animated.mp4');
    if (fl.includes('watermelon')) return encodeURI('/pastas_pods/ELFBAR BC 15.000/Watermelon Ice/Animated.mp4');
    return null;
  }

  return null;
};

// Helper: find the first flavor with an animated video for a product
const getFirstPodVideo = (product: Product): { video: string; flavor: string } | null => {
  const allFlavors = [
    ...product.flavors,
    ...Object.keys(product.flavorStock || {}).filter(f => (product.flavorStock?.[f] || 0) > 0)
  ];
  for (const f of allFlavors) {
    const vid = getPodSlideVideo(product.name, f);
    if (vid) return { video: vid, flavor: f };
  }
  return null;
};

const fallbackProducts: Product[] = [
  {
    id: "v400",
    name: "IGNITE V400 ICE",
    brand: "IGNITE",
    puffs: "400 Puffs",
    battery: "400mAh",
    description: "O clássico compacto da Ignite. Perfeito para quem busca discrição e sabor intenso em um formato pocket.",
    features: ["Design Minimalista", "Sabor Refinado", "Pronto para uso"],
    flavors: ["Watermelon", "Strawberry", "Mint", "Grape", "Blueberry", "Banana"]
  },
  {
    id: "iceking",
    name: "ELFBAR ICE KING 40.000",
    brand: "ELFBAR",
    puffs: "40.000 Puffs",
    battery: "850mAh (Recarregável)",
    description: "O rei da durabilidade. Com tecnologia Ice King, oferece uma experiência refrescante prolongada com visor digital de bateria e líquido.",
    features: ["Visor Digital", "Tecnologia Dual Mesh", "Fluxo de Ar Ajustável"],
    flavors: ["Watermelon Ice", "Pineapple Ice", "Peach Ice", "Miami Mint", "Mango Magic", "Grape Ice"]
  },
  {
    id: "v155",
    name: "IGNITE V155 ULTRA SLIM",
    brand: "IGNITE",
    puffs: "15.500 Puffs",
    battery: "650mAh (Recarregável)",
    description: "Elegância em formato Ultra Slim. A série V155 combina alta capacidade com um design extremamente fino e acabamento premium.",
    features: ["Corpo em Alumínio", "Carregamento Rápido", "Mesh Coil G2"],
    flavors: ["🍉 Watermelon Ice", "🍓 Strawberry Ice", "🍇 Grape Ice", "🍌 Banana Ice", "🍏 Green Apple", "🍓🥝 Strawberry Kiwi", "🫐 Blueberry Ice"]
  },
  {
    id: "te30000",
    name: "ELFBAR TE 30.000",
    brand: "ELFBAR",
    puffs: "30.000 Puffs",
    battery: "750mAh (Recarregável)",
    description: "Potência e ergonomia. O modelo TE traz um design futurista com transparência e performance consistente até o último puff.",
    features: ["Design Transparente", "Silencioso", "Sabor Constante"],
    flavors: ["🍬 Bubbaloo Tutti Frutti", "🍒 Cherry Strazz"]
  },
  {
    id: "v55",
    name: "IGNITE V55 ULTRA THIN",
    brand: "IGNITE",
    puffs: "5.500 Puffs",
    battery: "500mAh (Recarregável)",
    description: "A definição de portabilidade. O V55 é ultra fino, ideal para o dia a dia, sem abrir mão da qualidade Ignite.",
    features: ["Ultra Fino", "Acabamento Soft Touch", "Leveza Extrema"],
    flavors: ["🧊 Icy Mint"]
  },
  {
    id: "bc10000",
    name: "ELFBAR BC 10.000",
    brand: "ELFBAR",
    puffs: "10.000 Puffs",
    battery: "650mAh (Recarregável)",
    description: "O favorito mundial em sua melhor versão. 10 mil puffs de sabor puro com o design ergonômico que você já conhece.",
    features: ["Formato Ergonômico", "Recarregável Type-C", "Best-Seller"],
    flavors: ["🧊 Miami Mint", "🍍 Pineapple Ice", "🍇 Grape Ice", "🍓 Strawberry Ice"]
  },
  {
    id: "g8000",
    name: "OXBAR G8000",
    brand: "OXBAR",
    puffs: "8000 Puffs",
    battery: "650mAh (Recarregável)",
    description: "Design transparente e ergonômico com tecnologia de bobina mesh para o melhor sabor.",
    features: ["Mesh Coil", "Cordão Incluso"],
    flavors: ["Sakura Grape", "Fanta Strawberry", "Double Apple", "Mango Peach", "Peach Ice", "Rainbow Drop", "Watermelon Slushie"]
  },
  {
    id: "mt15000",
    name: "LOST MARY TURBO MT15000",
    brand: "LOST MARY",
    puffs: "15.000 Puffs",
    battery: "600mAh (Recarregável)",
    description: "Modo Turbo para nuvens densas ou Smooth para maior duração. Visor de líquido e bateria.",
    features: ["Modo Turbo/Smooth", "Visor Digital"],
    flavors: ["Winter Mint", "Watermelon Ice"]
  },
  {
    id: "gh23000",
    name: "ELFBAR GH23000",
    brand: "ELFBAR",
    puffs: "23.000 Puffs",
    battery: "850mAh (Recarregável)",
    description: "A série GH traz uma capacidade ultra massiva com um design elegante e visor de performance.",
    features: ["Ultra Durabilidade", "Tecnologia Triple Mesh"],
    flavors: ["Grape Ice", "Miami Mint", "Peach+", "Peach Mango Waterm", "Pineapple Ice", "Watermelon Ice"]
  },
  {
    id: "ice-nic",
    name: "OXBAR ICE-NIC 35.000",
    brand: "OXBAR",
    puffs: "35.000 Puffs",
    battery: "900mAh (Recarregável)",
    description: "O gigante da OXBAR. 35 mil puffs com resfriamento otimizado e visor completo.",
    features: ["Resfriamento Ice-Nic", "Visor de Alta Resolução"],
    flavors: ["White Gummy Watermelon", "Churro Milkshake", "Strawberry Splash", "Strawberry Shortcake", "Jewel Mighty Mint"]
  },
  {
    id: "fs18000",
    name: "ELFBAR FS18000 TOUCH",
    brand: "ELFBAR",
    puffs: "18.000 Puffs",
    battery: "800mAh (Recarregável)",
    description: "Inovação com tela touch para controle de potência e monitoramento total do dispositivo.",
    features: ["Tela Touch Screen", "Controle de Fluxo de Ar"],
    flavors: ["Peach Ice", "Double Apple", "Watermelon Bubblegum", "Blueberry Ice", "Watermelon Ice"]
  }
];

interface InterestItem {
  productId: string;
  productName: string;
  flavor: string;
  quantity: number;
}

const creditCardFees: Record<number, number> = {
  1: 4.39,
  2: 6.49,
  3: 7.54,
  4: 8.59,
  5: 9.65,
  6: 10.71,
  7: 14.41,
  8: 15.50,
  9: 16.62,
  10: 17.73,
  11: 18.87,
  12: 19.99
};

export function IgniteCatalog() {
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [activeId, setActiveId] = useState<string | null>(null);
  const { user, customerData, isClient, isAdmin, isBlocked, isPending } = useAuth();
  const [interestList, setInterestList] = useState<InterestItem[]>([]);
  const [lastSelectedFlavors, setLastSelectedFlavors] = useState<Record<string, string>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"cart" | "delivery" | "payment">("cart");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "cartao">("pix");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [installments, setInstallments] = useState<number>(1);
  const [clientInfo, setClientInfo] = useState({
    fullName: "",
    address: "",
    number: "",
    cep: "",
    phone: "",
    observations: ""
  });
  const [cepLoading, setCepLoading] = useState(false);
  const [cepFound, setCepFound] = useState<boolean | null>(null);
  const [fidelityRewards, setFidelityRewards] = useState<InterestItem[]>([]);
  const [maxFidelityPrice, setMaxFidelityPrice] = useState<number>(0);
  const [fidelityEligible, setFidelityEligible] = useState(false);
  const [availableTokens, setAvailableTokens] = useState<number>(0);
  const [orderSuccess, setOrderSuccess] = useState<{ id: string, message: string } | null>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [deliveryType, setDeliveryType] = useState<"express" | "pickup">("express");
  const [couponCode, setCouponCode] = useState("");
  const [shippingDiscount, setShippingDiscount] = useState(0);
  const [productDiscount, setProductDiscount] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);
  const [activeCouponType, setActiveCouponType] = useState<"shipping" | "amount" | "percentage" | null>(null);
  const [freeShippingAllSite, setFreeShippingAllSite] = useState(false);
  const [couponRedeemMode, setCouponRedeemMode] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobileView(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const unsub = subscribeToGeneralStats((stats) => {
      setFreeShippingAllSite(!!stats.freeShippingAllSite);
    });
    return () => unsub();
  }, []);

  // Pre-fill client info from customerData
  useEffect(() => {
    if (customerData) {
      setClientInfo(prev => ({
        ...prev,
        fullName: prev.fullName || customerData.name || "",
        phone: prev.phone || customerData.phone || ""
      }));
    }
  }, [customerData]);

  // Warranty System State
  const [myPurchasesOpen, setMyPurchasesOpen] = useState(false);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [customerClaims, setCustomerClaims] = useState<WarrantyClaim[]>([]);
  const [warrantyFormOpen, setWarrantyFormOpen] = useState(false);
  const [warrantyFormItem, setWarrantyFormItem] = useState<{
    orderId: string;
    orderCode: string;
    productName: string;
    flavor: string;
    quantity: number;
    confirmedAt: Date;
  } | null>(null);
  const [warrantyReason, setWarrantyReason] = useState<WarrantyReasonType>('inicializacao');
  const [warrantyDescription, setWarrantyDescription] = useState('');
  const [warrantyImages, setWarrantyImages] = useState<string[]>([]); // This will now hold both images and videos
  const [warrantyPhone, setWarrantyPhone] = useState('');
  const [warrantySubmitting, setWarrantySubmitting] = useState(false);
  const [tokenHistoryOpen, setTokenHistoryOpen] = useState(false);
  const [fidelityHowItWorksOpen, setFidelityHowItWorksOpen] = useState(false);

  const handleApplyCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) return;

    // Special Global Coupon — MDL051EN (legacy)
    if (code === "MDL051EN") {
      setShippingDiscount(20);
      setCouponError("");
      alert(`Cupom Especial ${code} aplicado! Frete grátis liberado.`);
      return;
    }

    // Special Global Coupon — MDL4 (available to ALL users: Lead + Client)
    if (code === "MDL4") {
      setShippingDiscount(20);
      setActiveCouponType("shipping");
      setCouponError("");
      alert(`🔥 Cupom MDL4 aplicado com sucesso! Frete Grátis liberado para este pedido!`);
      return;
    }

    setIsApplyingCoupon(true);
    setCouponError("");
    try {
      const { validateCoupon } = await import("../services/couponService");
      const result = await validateCoupon(couponCode);
      if (result.valid && result.coupon) {
        const isPartner = result.coupon.category === "partner" || !result.coupon.category;
        const isClient = customerData?.status === "active";

        if (isPartner && isClient) {
          setCouponError("Este cupom é exclusivo para novos membros (Leads).");
          setShippingDiscount(0);
          setProductDiscount(0);
          return;
        }

        setActiveCouponType(result.coupon.discountType);
        if (result.coupon.discountType === "shipping") {
          setShippingDiscount(20);
          setProductDiscount(0);
          if (couponCode.toUpperCase() === "RETIRADA") {
            setDeliveryType("pickup");
          }
          alert(`Cupom ${couponCode} aplicado! Frete grátis garantido.`);
        } else if (result.coupon.discountType === "percentage") {
          setProductDiscount(result.coupon.discountValue);
          setShippingDiscount(0);
          alert(`Cupom ${couponCode} aplicado! Desconto de ${result.coupon.discountValue}% ativado.`);
        } else {
          setProductDiscount(result.coupon.discountValue);
          setShippingDiscount(0);
          alert(`Cupom ${couponCode} aplicado! Desconto de R$ ${result.coupon.discountValue.toFixed(2)} ativado.`);
        }
        setCouponError("");
      } else {
        setShippingDiscount(0);
        setProductDiscount(0);
        setCouponError(result.message || "Cupom inválido.");
      }
    } catch (err) {
      setCouponError("Erro ao validar cupom.");
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const getTokenHistory = () => {
    if (!customerData) return [];

    type RawEvent = { date: string, desc: string, points: number, type: 'compra' | 'externa', rawDate: Date };
    const rawEvents: RawEvent[] = [];

    // 1. Parse manual notes
    if (customerData.internalNotes) {
      const notes = customerData.internalNotes.split('\n');
      notes.forEach(note => {
        const match = note.match(/\[(?:Compra Externa|Doação): (.*?)\] (\d+)x (.*)/);
        if (match) {
          const parts = match[1].split('/');
          const rawDate = parts.length === 3 ? new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0])) : new Date();
          rawEvents.push({
            date: match[1],
            desc: match[3],
            points: parseInt(match[2]),
            type: 'externa',
            rawDate
          });
        }
      });
    }

    // 2. Parse regular orders
    customerOrders.forEach(order => {
      if (order.status === 'confirmed') {
        const date = order.confirmedAt?.toDate() || order.timestamp?.toDate() || new Date();
        const items = order.items.filter(i => !i.price.includes("CORTESIA") && !i.price.includes("PERDA"));
        
        items.forEach(item => {
          rawEvents.push({
            date: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }),
            desc: `${item.productName} (${item.flavor})`,
            points: item.quantity || 1,
            type: 'compra',
            rawDate: date
          });
        });
      }
    });

    // 3. Sort Chronologically
    rawEvents.sort((a, b) => a.rawDate.getTime() - b.rawDate.getTime());
    
    // 4. Expand into individual tokens for sequential numbering
    const expanded: { date: string, desc: string, num: string, type: 'compra' | 'externa' }[] = [];
    let count = 0;
    
    rawEvents.forEach(event => {
      for (let i = 0; i < event.points; i++) {
        count++;
        expanded.push({
          date: event.date,
          desc: event.desc,
          num: `${count}/10.`,
          type: event.type
        });
      }
    });

    return expanded.reverse();
  };

  // Load customer orders + warranty claims
  useEffect(() => {
    if (!customerData?.id) return;
    const unsub = subscribeToOrders((allOrders) => {
      const myOrders = allOrders.filter(o => {
        // Match by Customer ID (Best)
        const matchesId = o.customerId === customerData.id;

        // Match by Phone (Fallback for guest orders or phone mismatches)
        const orderPhone = o.clientInfo?.phone?.replace(/\D/g, '');
        const userPhone = customerData.phone?.replace(/\D/g, '');
        const matchesPhone = !!userPhone && !!orderPhone && (orderPhone.endsWith(userPhone) || userPhone.endsWith(orderPhone));

        return (o.status === 'confirmed' || o.status === 'pending') && (matchesId || matchesPhone);
      });
      setCustomerOrders(myOrders);
    });
    return () => unsub();
  }, [customerData?.id, customerData?.phone]);

  useEffect(() => {
    if (!customerData?.id) return;
    const unsub = subscribeToCustomerClaims(customerData.id, (claims) => {
      setCustomerClaims(claims);
    });
    return () => unsub();
  }, [customerData?.id]);

  // Parse price string like "R$ 150,00" to number 150
  const parsePrice = (priceStr: string) => {
    return parseFloat(priceStr.replace(/[^\d,]/g, '').replace(',', '.')) || 0;
  };

  useEffect(() => {
    // Loyalty Eligibility Calculation (Runs for Clients AND Guests)
    const points = customerData?.loyaltyPoints || 0;
    const cartQty = interestList.reduce((sum, i) => sum + i.quantity, 0);

    // Eligible if (points + cart) >= 10 OR if cart alone >= 10 (for guests)
    const totalPoints = points + cartQty;
    const tokens = Math.floor(totalPoints / 10);
    const eligible = tokens > 0;
    
    setAvailableTokens(tokens);
    setFidelityEligible(eligible);

    // SAFETY: If no longer eligible, clear the reward selection immediately
    if (!eligible) {
      setFidelityRewards([]);
    } else if (fidelityRewards.length > tokens) {
      setFidelityRewards(prev => prev.slice(0, tokens));
    }

    if (eligible) {
      const products_map = products.reduce((acc: Record<string, Product>, p) => { acc[p.id] = p; return acc; }, {});
      let highestInCart = 250;

      if (interestList.length > 0) {
        let foundHighest = 0;
        interestList.forEach(item => {
          const pPriceStr = products_map[item.productId]?.price || "R$ 0,00";
          const pVal = parsePrice(pPriceStr);
          if (pVal > foundHighest) foundHighest = pVal;
        });
        if (foundHighest > 0) highestInCart = foundHighest;
      }
      setMaxFidelityPrice(highestInCart);
    } else {
      setFidelityEligible(false);
    }
  }, [isClient, customerData, interestList, products, fidelityRewards.length]);

  useEffect(() => {
    const unsubscribe = subscribeToProducts((fetched) => {
      // Prioritize database products. Only show fallbacks if DB is completely unavailable or first load.
      setProducts(fetched);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToBanners((fetched) => {
      setBanners(fetched.filter(b => b.active));
    });
    return () => unsubscribe();
  }, []);

  const [hasAutoOpened, setHasAutoOpened] = useState(false);

  useEffect(() => {
    // Auto-open drawer when reaching 10 items (fidelity)
    if (fidelityEligible && !hasAutoOpened && interestList.length > 0) {
      setDrawerOpen(true);
      setHasAutoOpened(true);
      // Small delay to ensure render
      setTimeout(() => {
        const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3');
        audio.volume = 0.2;
        audio.play().catch(() => { }); // Ignore if browser blocks audio
      }, 500);
    }
    // Reset auto-open if eligible becomes false (e.g. removed item)
    if (!fidelityEligible) setHasAutoOpened(false);
  }, [fidelityEligible, hasAutoOpened, interestList.length]);

  const toggleFlavor = (productId: string, productName: string, flavor: string) => {
    setInterestList(prev => {
      const exists = prev.find(item => item.productId === productId && item.flavor === flavor);
      let newList;
      if (exists) {
        newList = prev.filter(item => !(item.productId === productId && item.flavor === flavor));
      } else {
        newList = [...prev, { productId, productName, flavor, quantity: 1 }];

        // Auto-apply MDL4 coupon when in redeem mode and adding an item
        if (couponRedeemMode) {
          setCouponCode("MDL4");
          setShippingDiscount(20);
          setActiveCouponType("shipping");
          setCouponError("");
          setCouponRedeemMode(false);
          // Open the drawer automatically after a short delay
          setTimeout(() => {
            setDrawerOpen(true);
          }, 400);
        }
      }

      // Update last selected flavor for this product to drive animation
      const productFlavors = newList.filter(i => i.productId === productId);
      if (productFlavors.length > 0) {
        setLastSelectedFlavors(last => ({ ...last, [productId]: productFlavors[productFlavors.length - 1].flavor }));
      } else {
        setLastSelectedFlavors(last => {
          const next = { ...last };
          delete next[productId];
          return next;
        });
      }

      return newList;
    });
  };

  const removeItem = (productId: string, flavor: string) => {
    setInterestList(prev => prev.filter(item => !(item.productId === productId && item.flavor === flavor)));
  };

  const updateQuantity = (productId: string, flavor: string, delta: number) => {
    setInterestList(prev => prev.map(item => {
      if (item.productId === productId && item.flavor === flavor) {
        const product = products.find(p => p.id === productId);
        let stock = 99; // Default for fallback or missing stock

        if (product && product.flavorStock) {
          const stockKeys = Object.keys(product.flavorStock);
          const matchedKey = stockKeys.find(k => k.trim().toLowerCase() === flavor.trim().toLowerCase());
          if (matchedKey) stock = product.flavorStock[matchedKey];
        }

        const newQty = Math.max(1, Math.min(stock, item.quantity + delta));
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };



  const scrollToSection = (id: string) => {
    const element = document.getElementById(`product-${id}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveId(id);
      // Removed setInterestList([]) and setLastSelectedFlavors({}) to prevent losing cart items
    }
  };

  const handleCepChange = async (cep: string) => {
    const cleanedCep = cep.replace(/\D/g, "");
    setClientInfo(prev => ({ ...prev, cep: cleanedCep }));
    setCepFound(null);

    if (cleanedCep.length === 8) {
      setCepLoading(true);
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanedCep}/json/`);
        const data = await response.json();
        if (!data.erro) {
          setClientInfo(prev => ({
            ...prev,
            address: `${data.logradouro}${data.bairro ? `, ${data.bairro}` : ""}${data.localidade ? ` - ${data.localidade}/${data.uf}` : ""}`
          }));
          setCepFound(true);
        } else {
          setCepFound(false);
          alert("CEP não encontrado.");
        }
      } catch (error) {
        console.error("Erro ao buscar CEP:", error);
        setCepFound(false);
      } finally {
        setCepLoading(false);
      }
    }
  };

  const finalizeConsultation = async () => {
    if (interestList.length === 0 && fidelityRewards.length === 0) return;

    // RULE: Redemption requires a purchase
    if (fidelityRewards.length > 0 && interestList.length === 0) {
      alert("🎁 Para resgatar o seu produto de FIDELIDADE, você precisa adicionar pelo menos 1 produto pago à sua lista de interesse.");
      return;
    }

    if (checkoutStep === "cart") {
      setCheckoutStep("delivery");
      return;
    }

    if (checkoutStep === "delivery") {
      // Validation for step 2
      if (!clientInfo.fullName || !clientInfo.address || !clientInfo.number || !clientInfo.cep) {
        alert("Por favor, preencha todos os campos obrigatórios para entrega.");
        return;
      }
      if (!clientInfo.fullName.trim().includes(" ")) {
        alert("Por favor, informe seu nome e sobrenome.");
        return;
      }
      setCheckoutStep("payment");
      return;
    }

    // If we are in "payment" step, we actually submit the order

    // Validation
    if (!clientInfo.fullName || !clientInfo.address || !clientInfo.number || !clientInfo.cep) {
      alert("Por favor, preencha todos os campos obrigatórios para entrega.");
      return;
    }

    if (!clientInfo.fullName.trim().includes(" ")) {
      alert("Por favor, informe seu nome e sobrenome.");
      return;
    }

    try {
      const effectiveShippingDiscount = freeShippingAllSite ? 20 : shippingDiscount;

      // Find the price for items
      const products_map = products.reduce((acc: Record<string, Product>, p) => { acc[p.id] = p; return acc; }, {});
      const orderItems = interestList.map(item => ({
        productId: item.productId,
        productName: item.productName,
        flavor: item.flavor,
        quantity: item.quantity,
        price: products_map[item.productId]?.price || "Consulte-nos",
        purchasePrice: products_map[item.productId]?.purchasePrice || ""
      }));

      // If user selected gifts, add them to the technical order items
      if (fidelityRewards.length > 0) {
        fidelityRewards.forEach(reward => {
          orderItems.push({
            productId: reward.productId,
            productName: `🎁 CORTESIA: ${reward.productName}`,
            flavor: reward.flavor,
            quantity: 1,
            price: "CORTESIA (Fidelidade)",
            purchasePrice: "R$ 0,00"
          });
        });
      }

      // Generate ID and build message BEFORE Firestore save to avoid popup blockers
      const orderId = generateOrderId();

      const itemsText = interestList.length > 0
        ? interestList.map(item => {
          const p = products_map[item.productId];
          const unitPrice = p?.price || "Consulte-nos";
          const quantity = item.quantity || 1;
          const totalLine = parsePrice(unitPrice) * quantity;
          const formattedTotal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalLine).replace(/\u00A0/, '');

          return `\u{1F4E6} *${item.productName}* (${quantity}x)\n   \u{2935} Sabor: ${getFlavorWithEmoji(item.flavor)}\n   \u{1F4B0} Unitário: ${unitPrice.replace('R$ ', 'R$')}\n   \u{2728} Subtotal: ${formattedTotal}`;
        }).join("\n\n")
        : "_Apenas resgate de cortesia_";

      // Add Reward to text if present
      const giftText = fidelityRewards.length > 0 ? `\n\n\u{1F381} *RESGATE CARTÃO FIDELIDADE*\n` + fidelityRewards.map(reward => `\u{1F4E6} *${reward.productName}*\n   \u{2935} Sabor: ${getFlavorWithEmoji(reward.flavor)}\n   \u{1F4B0} Valor: *GRÁTIS*`).join('\n\n') : "";

      // Total Calculation for message
      const productsTotalRaw = interestList.reduce((acc, item) => {
        const p = products_map[item.productId];
        return acc + (parsePrice(p?.price || "0") * (item.quantity || 1));
      }, 0);

      let actualDiscountAmount = 0;
      if (activeCouponType === "percentage") {
        actualDiscountAmount = productsTotalRaw * (productDiscount / 100);
      } else if (activeCouponType === "amount") {
        actualDiscountAmount = productDiscount;
      }

      const productsTotal = Math.max(0, productsTotalRaw - actualDiscountAmount);
      const shippingCost = 20 - effectiveShippingDiscount;
      const totalOrder = productsTotal + Math.max(0, shippingCost);

      const formattedCep = clientInfo.cep.length === 8
        ? `${clientInfo.cep.slice(0, 5)}-${clientInfo.cep.slice(5)}`
        : clientInfo.cep;

      let finalTotal = totalOrder;
      let taxAmount = 0;
      let subtotalMsg = "";

      if (actualDiscountAmount > 0) {
        subtotalMsg += `\n\n\u{1F3AB} *DESCONTO APLICADO (Cupom: ${couponCode})*\n   \u{21B3} Valor Abatido: - ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(actualDiscountAmount).replace(/\u00A0/, '')}`;
      }

      if (effectiveShippingDiscount >= 20) {
        if (freeShippingAllSite && shippingDiscount < 20) {
          subtotalMsg += `\n\n\u{1F69A} *ENTREGA EXPRESSA* (Custo Zero - Promoção Frete Grátis)`;
        } else {
          subtotalMsg += `\n\n\u{1F69A} *ENTREGA EXPRESSA* (Custo Zero via Cupom: ${couponCode})`;
        }
      } else if (deliveryType === 'pickup') {
        subtotalMsg += `\n\n\u{1F69A} *RETIRADA EM MÃOS* (Custo Zero)`;
      } else {
        subtotalMsg += `\n\n\u{1F69A} *ENTREGA EXPRESSA* (Porto Alegre e Região): R$20,00`;
      }

      const shippingDisplay = effectiveShippingDiscount >= 20 ? "GRÁTIS" : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Math.max(0, 20 - effectiveShippingDiscount)).replace(/\u00A0/, '');

      if (paymentMethod === "cartao") {
        const taxPercentage = creditCardFees[installments];
        // Nova fórmula: Cálculo de markup direto conforme tabela de referência
        finalTotal = totalOrder * (1 + (taxPercentage / 100));
        taxAmount = finalTotal - totalOrder;

        subtotalMsg += `\n\u{1F4B3} *PAGAMENTO VIA LINK DE PAGAMENTO* em ${installments}x`;
        subtotalMsg += `\n   \u{21B3} Valor Do Produto: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(productsTotal).replace(/\u00A0/, '')}`;
        subtotalMsg += `\n   \u{21B3} Valor De Envio: ${shippingDisplay}`;
        subtotalMsg += `\n   \u{21B3} *SUBTOTAL (Produto + Frete): ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalOrder).replace(/\u00A0/, '')}*`;
        subtotalMsg += `\n   \u{21B3} Taxa Link De Pagamento (${taxPercentage.toFixed(2).replace('.', ',')}%): +${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(taxAmount).replace(/\u00A0/, '')}`;
      } else {
        subtotalMsg += `\n\u{1F4B3} *PAGAMENTO VIA PIX (Sem Taxa)*`;
        subtotalMsg += `\n   \u{21B3} Valor Do Produto: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(productsTotal).replace(/\u00A0/, '')}`;
        subtotalMsg += `\n   \u{21B3} Valor De Envio: ${shippingDisplay}`;
      }

      const formattedTotalOrder = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(finalTotal).replace(/\u00A0/, '');

      const addressInfo = (deliveryType === 'pickup')
        ? `\u{1F6B6} *Modalidade:* Retirada em Mãos`
        : `\u{1F4CD} *DADOS PARA ENTREGA*\n──────────────────\n\u{1F464} *Nome:* ${clientInfo.fullName}\n\u{1F3E0} *Endereço:* ${clientInfo.address}\n\u{1F522} *Número:* ${clientInfo.number}\n\u{1F4EC} *CEP:* ${formattedCep}\n\u{1F4F1} *Contato:* ${formatPhone(clientInfo.phone) || "Não informado"}\n\u{1F4DD} *OBSERVAÇÃO:* ${clientInfo.observations || "Nenhuma"}\n──────────────────`.trim();

      const header = `\u{1F680} *NOVO PEDIDO - MEDELLIN REAL*\n\u{1F194} *Código do Pedido: ${orderId}*\n\n${itemsText}${giftText}${subtotalMsg}\n\n\u{2B50} *TOTAL DO PEDIDO: ${formattedTotalOrder}*\n\n${addressInfo}`;
      const footer = `\n\nPedido registrado com código ${orderId}. Aguardando confirmação de pagamento.`;
      const guestNotice = (!user || (!isClient && !isAdmin)) ? `\n\n⚠️ *Atenção:* Este cliente ainda não possui cadastro na plataforma Medellin Real.` : "";

      const fullMessage = `${header}${footer}${guestNotice}`;

      setIsSubmitting(true);

      try {
        // Save order to Firebase MUST happen before redirecting
        await createOrder(
          orderItems,
          clientInfo,
          orderId,
          fidelityRewards.length > 0 ? 'fidelidade' : 'venda',
          paymentMethod,
          paymentMethod === 'cartao' ? installments : undefined,
          customerData?.id,
          customerData?.username,
          deliveryType,
          (effectiveShippingDiscount > 0 || productDiscount > 0)
            ? (couponCode || (freeShippingAllSite ? "FRETE_GRATIS_SITE" : undefined))
            : undefined,
          effectiveShippingDiscount,
          productDiscount
        );

        // Store success state for the UI
        setOrderSuccess({ id: orderId, message: fullMessage });

        // Use specialized helper for robust redirection on mobile (fixes "black screen")
        openWhatsApp("555196361194", fullMessage);
        
        // Reset form
        setInterestList([]);
        setLastSelectedFlavors({});
        setCheckoutStep("cart");
        setClientInfo({ fullName: "", address: "", number: "", cep: "", phone: "", observations: "" });
        setPaymentMethod("pix");
        setInstallments(1);
        setFidelityRewards([]);
        setFidelityEligible(false);
        // DO NOT close drawer here anymore, we want to show the success state
      } catch (err: any) {
        console.error("ERRO DETALHADO FIREBASE:", err);
        const errorMsg = err?.message || "Erro desconhecido";
        const errorCode = err?.code || "no_code";
        alert(`FALHA NO REGISTRO: ${errorMsg} (${errorCode})\n\nVerifique sua conexão ou contate o suporte.`);
      } finally {
        setIsSubmitting(false);
      }
    } catch (error) {
      console.error("Erro ao preparar pedido:", error);
      alert("Houve um problema ao processar seu pedido. Tente novamente.");
    }
  };

  const openWhatsAppSingle = (productName: string, productId: string) => {
    const productItems = interestList.filter(item => item.productId === productId);
    const product = products.find(p => p.id === productId);
    const price = product?.price || "Consulte-nos";
    let message = "";

    if (isClient || isAdmin) {
      const flavorsText = productItems.length > 0
        ? ` / Sabores: ${productItems.map(i => getFlavorWithEmoji(i.flavor).toUpperCase()).join(", ")}`
        : "";
      message = `Olá, vi o catálogo e queria mais informações sobre: ${productName}${flavorsText}.\n💰 Valor: ${price}`;
    } else {
      const flavorsText = productItems.length > 0
        ? ` / Sabores: ${productItems.map(i => getFlavorWithEmoji(i.flavor).toUpperCase()).join(", ")}`
        : "";
      message = `Olá, vi o catálogo e gostaria de solicitar mais informações sobre o produto: ${productName}${flavorsText}.\n💰 Valor: ${price}\n\n⚠️ *Atenção:* Este cliente ainda não possui cadastro na plataforma Medellin Real.`;
    }

    openWhatsApp("555196361194", message);
  };

  const handleWarrantyImageUpload = async (files: FileList) => {
    if (warrantyImages.length + files.length > 15) {
      alert("Máximo de 15 arquivos por solicitação.");
      return;
    }
    try {
      const newImages: string[] = [];
      for (let i = 0; i < Math.min(files.length, 15 - warrantyImages.length); i++) {
        const file = files[i];
        if (file.size > 8 * 1024 * 1024) { // 8MB limit for each file to avoid browser lag
          alert(`O arquivo ${file.name} é muito grande. Máximo 8MB.`);
          continue;
        }
        const b64 = await fileToBase64(file);
        newImages.push(b64);
      }
      setWarrantyImages(prev => [...prev, ...newImages]);
    } catch (err) {
      console.error("Image conversion error:", err);
      alert("Erro ao processar imagem. Tente outra.");
    }
  };

  const handleWarrantySubmit = async () => {
    if (!warrantyFormItem || !customerData) return;
    if (!warrantyDescription.trim()) {
      alert("Por favor, descreva o problema.");
      return;
    }
    const phone = warrantyPhone || customerData.phone || '';
    if (!phone) {
      alert("Por favor, informe seu WhatsApp.");
      return;
    }

    setWarrantySubmitting(true);
    try {
      const eligibility = getWarrantyEligibility(warrantyFormItem.confirmedAt);
      if (!eligibility.eligible || !eligibility.level) {
        alert("Este produto está fora do prazo de garantia.");
        setWarrantySubmitting(false);
        return;
      }

      // Check total base64 size to avoid Firestore 1MB limit
      const totalImageSize = warrantyImages.reduce((sum, img) => sum + img.length, 0);
      const imagesToSave = totalImageSize > 700000 ? [] : warrantyImages; // ~700KB safety limit
      if (totalImageSize > 700000) {
        console.warn(`Images too large (${(totalImageSize / 1024).toFixed(0)}KB), saving without images`);
      }

      await createWarrantyClaim({
        orderId: warrantyFormItem.orderId,
        orderCode: warrantyFormItem.orderCode,
        customerId: customerData.id,
        customerName: customerData.name,
        customerPhone: phone,
        productName: warrantyFormItem.productName,
        flavor: warrantyFormItem.flavor.toUpperCase(),
        quantity: warrantyFormItem.quantity,
        reasonType: warrantyReason,
        description: warrantyDescription,
        mediaBase64: imagesToSave,
        analysisLevel: eligibility.level,
        daysSincePurchase: eligibility.days,
        status: 'solicitada',
        orderConfirmedAt: warrantyFormItem.confirmedAt as any,
      });

      // Generate WhatsApp message
      const reasonLabels: Record<WarrantyReasonType, string> = {
        inicializacao: 'Erro de inicialização do Produto',
        vazamento: 'Vazamento de Essência',
        ativacao: 'Erro de Ativação/Vaporização indesejada',
        energia: 'Queda Brusca de Energia e/ou Essência',
        outro: 'Outro',
      };
      const purchaseDate = warrantyFormItem.confirmedAt;
      const requestDate = new Date();
      const purchaseDateStr = purchaseDate.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      const requestDateStr = requestDate.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

      // Calculate precise usage time
      const diffMs = requestDate.getTime() - purchaseDate.getTime();
      const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
      const usageDays = Math.floor(totalHours / 24);
      const usageRemainingHours = totalHours % 24;

      const whatsMsg = `🔧 *SOLICITAÇÃO DE GARANTIA — MEDELLIN REAL*\n\n🆔 Pedido: ${warrantyFormItem.orderCode}\n📦 Produto: ${warrantyFormItem.productName}\n🍬 SABOR: ${warrantyFormItem.flavor.toUpperCase()}\n📋 Motivo: ${reasonLabels[warrantyReason]}\n📝 Descrição: ${warrantyDescription}\n\n📅 *Data da Compra:* ${purchaseDateStr}\n📝 *Data da Solicitação:* ${requestDateStr}\n⏳ *Dias em utilização:* ${usageDays} dias e ${usageRemainingHours} horas\n✅ *Solicitação registrada no sistema e aguardando analise*\n\n📊 Nível: ${eligibility.level === 'normal' ? 'Análise padrão' : 'Análise Detalhada'}\n\n👤 Cliente: ${customerData.name}\n📱 WhatsApp: ${formatPhone(phone)}\n${warrantyImages.length > 0 ? `📷 Anexos: ${warrantyImages.length} mídia(s) anexada(s) no sistema (Fotos/Vídeos)` : ''}\n\n_Solicitação registrada automaticamente no sistema._`;

      openWhatsApp("555196361194", whatsMsg);

      // Reset form
      setWarrantyFormOpen(false);
      setWarrantyFormItem(null);
      setWarrantyReason('defeito');
      setWarrantyDescription('');
      setWarrantyImages([]);
      setWarrantyPhone('');
    } catch (err: any) {
      console.error("Warranty submission error:", err);
      const errorMsg = err?.message || "Erro desconhecido";
      const errorCode = err?.code || "no_code";
      alert(`Erro ao enviar solicitação: ${errorMsg} (${errorCode})`);
    } finally {
      setWarrantySubmitting(false);
    }
  };

  const openFreeShippingWhatsApp = () => {
    openWhatsApp("555196361194", "Olá!\nQuero usar o cupom MDL4 e ter Frete Grátis no meu pedido!");
  };

  return (
    <div className="bg-black">
      {/* ── FLOATING RESGATAR CUPOM MDL4 BUTTON — shows only when cart is empty ── */}
      <AnimatePresence>
        {(PROMO_CONFIG.active || freeShippingAllSite) && !drawerOpen && interestList.length === 0 && shippingDiscount === 0 && (
          <motion.button
            key="redeem-mdl4-btn"
            initial={{ opacity: 0, x: -60, scale: 0.8 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -60, scale: 0.8 }}
            transition={{ type: "spring", damping: 20, stiffness: 200 }}
            onClick={() => setCouponRedeemMode(prev => !prev)}
            className={cn(
              "fixed bottom-8 left-8 z-[60] flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-xl cursor-pointer border transition-all duration-300",
              couponRedeemMode
                ? "bg-gradient-to-r from-[#FFD700] to-[#FF8A00] border-[#FFD700]/60 shadow-[0_0_25px_rgba(255,215,0,0.5)]"
                : "bg-gradient-to-r from-[#FF6A00] to-[#FF8A00] border-white/20 shadow-[0_4px_20px_rgba(255,106,0,0.4)] hover:shadow-[0_0_30px_rgba(255,106,0,0.7)]"
            )}
          >
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-black whitespace-nowrap">
              {couponRedeemMode ? (
                <>👇 Escolha o item</>
              ) : (
                <>🎟️ Cupom <span className="bg-black text-[#FFD700] px-1.5 py-0.5 rounded font-black tracking-widest ml-0.5">MDL4</span></>
              )}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Interest List Counter — only show when MDL4 redeem mode is OFF */}
      <AnimatePresence>
        {interestList.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            onClick={() => setDrawerOpen(true)}
            className="fixed bottom-8 right-8 z-[60] flex items-center gap-3 bg-white/[0.02] backdrop-blur-md border border-white/10 px-4 py-3 rounded-full shadow-2xl cursor-pointer hover:bg-white/[0.06] transition-all group"
          >
            <div className={cn(
              "w-9 h-9 rounded-full flex items-center justify-center text-white font-black text-xs shadow-2xl group-hover:scale-110 transition-transform",
              "bg-brand-orange shadow-brand-orange/40"
            )}>
              {interestList.length}
            </div>
            <span className="text-[10px] uppercase tracking-[0.25em] text-white/50 pr-2 font-bold group-hover:text-white/80 transition-colors">
              Ver Carrinho
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Side Drawer (Interest List) */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setDrawerOpen(false);
                setCheckoutStep("cart");
              }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70]"
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-full max-w-md bg-black/60 backdrop-blur-xl border-l border-white/10 z-[80] shadow-2xl flex flex-col"
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black text-white tracking-widest uppercase flex items-center gap-3">
                    {orderSuccess ? 'Sucesso! 🚀' : 'Sua Lista'}
                    {!orderSuccess && (
                      <span className="text-[10px] bg-brand-orange/20 text-brand-orange px-2 py-0.5 rounded-full border border-brand-orange/30 ml-2">
                        {checkoutStep === "cart" ? "1/3" : checkoutStep === "delivery" ? "2/3" : "3/3"}
                      </span>
                    )}
                  </h3>
                  <p className="text-[10px] text-white/30 uppercase tracking-[0.3em] mt-1">
                    {orderSuccess ? 'Pedido Registrado' : checkoutStep === "cart" ? 'Itens de interesse' : checkoutStep === "delivery" ? 'Dados de Entrega' : 'Pagamento e Resumo'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setDrawerOpen(false);
                    setCheckoutStep("cart");
                    setOrderSuccess(null);
                  }}
                  className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-6">
                {orderSuccess ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="h-full flex flex-col items-center justify-center text-center space-y-8"
                  >
                    <div className="w-24 h-24 bg-green-500/20 rounded-full flex items-center justify-center border border-green-500/30">
                      <CheckCircle2 className="w-12 h-12 text-green-500" />
                    </div>
                    
                    <div>
                      <h4 className="text-2xl font-black text-white uppercase tracking-tighter mb-4">Pedido Confirmado!</h4>
                      <p className="text-white/40 text-[10px] uppercase tracking-[0.3em] leading-relaxed max-w-[250px] mx-auto">
                        ID DO PEDIDO: <span className="text-brand-orange">{orderSuccess.id}</span>
                      </p>
                      <p className="text-white/60 text-xs mt-6 leading-relaxed">
                        Seu pedido foi registrado em nossa rede. <br/>
                        Agora, basta clicar no botão abaixo para concluir o envio via WhatsApp.
                      </p>
                    </div>

                    <button
                      onClick={() => openWhatsApp("555196361194", orderSuccess.message)}
                      className="w-full py-6 bg-brand-orange text-white rounded-3xl text-[11px] font-black uppercase tracking-[0.4em] hover:bg-brand-orange/80 transition-all shadow-[0_0_50px_rgba(255,106,0,0.4)] flex items-center justify-center gap-4"
                    >
                      <Phone className="w-5 h-5" />
                      Enviar no WhatsApp
                    </button>

                    <button
                      onClick={() => {
                        setOrderSuccess(null);
                        setDrawerOpen(false);
                      }}
                      className="text-[9px] uppercase tracking-[0.2em] text-white/20 hover:text-white transition-colors"
                    >
                      Voltar para o Catálogo
                    </button>
                  </motion.div>
                ) : checkoutStep === "delivery" ? (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="space-y-4 pb-4"
                  >
                    <div className="flex items-center gap-4 mb-8">
                      <button
                        onClick={() => setCheckoutStep("cart")}
                        className="text-[10px] uppercase tracking-[0.2em] text-white/40 hover:text-white transition-colors"
                      >
                        ← Voltar para a lista
                      </button>
                    </div>

                    <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em] mb-4 opacity-70">Informações de Entrega</h4>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-[11px] uppercase tracking-[0.2em] text-white/50 ml-2 font-bold">Nome Completo</label>
                        <input
                          type="text"
                          value={clientInfo.fullName}
                          onChange={(e) => setClientInfo(prev => ({ ...prev, fullName: e.target.value }))}
                          placeholder="Ex: João Silva"
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-base focus:outline-none focus:border-brand-orange/50 transition-colors shadow-inner"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] uppercase tracking-[0.2em] text-white/50 ml-2 font-bold">CEP (Busca automática)</label>
                        <div className="relative">
                          <input
                            type="text"
                            maxLength={8}
                            value={clientInfo.cep}
                            onChange={(e) => handleCepChange(e.target.value)}
                            placeholder="00000000"
                            className={cn(
                              "w-full bg-white/[0.03] border rounded-2xl px-5 py-4 text-white text-base focus:outline-none transition-colors shadow-inner",
                              cepFound === true ? "border-green-500/50" : cepFound === false ? "border-red-500/50" : "border-white/10 focus:border-brand-orange/50"
                            )}
                          />
                          <div className="absolute right-5 top-1/2 -translate-y-1/2 flex items-center">
                            {cepLoading && (
                              <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                            )}
                            {cepFound === true && (
                              <CheckCircle2 className="w-5 h-5 text-green-500" />
                            )}
                            {cepFound === false && (
                              <XCircle className="w-5 h-5 text-red-500" />
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] uppercase tracking-[0.2em] text-white/50 ml-2 font-bold">Endereço (Rua e Bairro)</label>
                        <input
                          type="text"
                          value={clientInfo.address}
                          onChange={(e) => setClientInfo(prev => ({ ...prev, address: e.target.value }))}
                          placeholder="Rua, Bairro, Cidade - UF"
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-base focus:outline-none focus:border-brand-orange/50 transition-colors shadow-inner"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[11px] uppercase tracking-[0.2em] text-white/50 ml-2 font-bold">Nº</label>
                          <input
                            type="text"
                            value={clientInfo.number}
                            onChange={(e) => setClientInfo(prev => ({ ...prev, number: e.target.value }))}
                            placeholder="123"
                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-base focus:outline-none focus:border-brand-orange/50 transition-colors shadow-inner"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[11px] uppercase tracking-[0.2em] text-white/50 ml-2 font-bold">WhatsApp/Contato</label>
                          <input
                            type="text"
                            value={formatPhone(clientInfo.phone)}
                            onChange={(e) => setClientInfo(prev => ({ ...prev, phone: e.target.value.replace(/\D/g, '').slice(0, 11) }))}
                            placeholder="(00) 00000-0000"
                            className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-base focus:outline-none focus:border-brand-orange/50 transition-colors shadow-inner"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[11px] uppercase tracking-[0.2em] text-white/50 ml-2 font-bold">Observações (Opcional)</label>
                        <textarea
                          value={clientInfo.observations}
                          onChange={(e) => setClientInfo(prev => ({ ...prev, observations: e.target.value }))}
                          placeholder="Ex: Deixar na portaria, campainha estragada..."
                          rows={2}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-base focus:outline-none focus:border-brand-orange/50 transition-colors resize-none shadow-inner"
                        />
                      </div>
                    </div>
                  </motion.div>
                ) : checkoutStep === "payment" ? (
                   <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="space-y-6 pb-4"
                  >
                    <div className="flex items-center gap-4 mb-8">
                      <button
                        onClick={() => setCheckoutStep("delivery")}
                        className="text-[10px] uppercase tracking-[0.2em] text-white/40 hover:text-white transition-colors"
                      >
                        ← Voltar para entrega
                      </button>
                    </div>

                    <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl">
                      <p className="text-white text-[10px] font-black uppercase tracking-widest flex items-center mb-3">
                        <span className="text-brand-orange mr-2">✦</span> Cupom de Desconto
                      </p>

                      {/* MDL4 Quick-Apply Banner */}
                      {(PROMO_CONFIG.active || freeShippingAllSite) && shippingDiscount === 0 && (
                        <button
                          onClick={() => {
                            setCouponCode("MDL4");
                            setShippingDiscount(20);
                            setActiveCouponType("shipping");
                            setCouponError("");
                          }}
                          className="w-full mb-3 py-2.5 rounded-xl bg-gradient-to-r from-[#FFD700]/15 to-[#FF8A00]/15 border border-[#FFD700]/40 hover:border-[#FFD700]/80 transition-all flex items-center justify-center gap-2 group/mdl4"
                        >
                          <span className="text-[10px] font-black uppercase tracking-widest text-white/70 group-hover/mdl4:text-white transition-colors">
                            🎟️ Aplicar Cupom
                          </span>
                          <span className="bg-black text-[#FFD700] px-2 py-0.5 rounded-md font-black tracking-widest text-[11px] shadow-[0_0_8px_rgba(255,215,0,0.4)] group-hover/mdl4:shadow-[0_0_14px_rgba(255,215,0,0.7)] transition-all">
                            MDL4
                          </span>
                          <span className="text-[10px] font-black uppercase tracking-widest text-[#FFD700]">
                            = FRETE GRÁTIS
                          </span>
                        </button>
                      )}

                      <div className="flex flex-col gap-2">
                        <input
                          type="text"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          placeholder="CÓDIGO DO CUPOM"
                          className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-brand-orange transition-all font-mono"
                        />
                        <button
                          onClick={handleApplyCoupon}
                          disabled={isApplyingCoupon || !couponCode}
                          className="w-full py-3 bg-brand-orange text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-brand-purple transition-all disabled:opacity-20 flex items-center justify-center"
                        >
                          {isApplyingCoupon ? "..." : "Aplicar Cupom"}
                        </button>
                      </div>
                      {couponError && <p className="mt-2 text-[9px] text-red-500 uppercase tracking-widest font-black">{couponError}</p>}
                      {(shippingDiscount > 0 || freeShippingAllSite) && !couponError && (
                        <p className="mt-2 text-[9px] text-green-500 uppercase tracking-widest font-black flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Frete Grátis Ativado!
                          {couponCode === "MDL4" && <span className="text-[#FFD700] ml-1">(Cupom MDL4)</span>}
                        </p>
                      )}
                    </div>

                    <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl">
                      <p className="text-white text-[10px] font-black uppercase tracking-widest flex items-center mb-4">
                        <span className="text-brand-purple mr-2">✦</span> Forma de Pagamento
                      </p>
                      <div className="grid grid-cols-2 gap-3 mb-3">
                        <button
                          onClick={() => setPaymentMethod("pix")}
                          className={cn(
                            "py-3 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all border",
                            paymentMethod === "pix" ? "bg-green-500/20 border-green-500/50 text-green-400" : "bg-black/40 border-white/10 text-white/40 hover:bg-white/5"
                          )}
                        >
                          PIX
                        </button>
                        <button
                          onClick={() => setPaymentMethod("cartao")}
                          className={cn(
                            "py-3 rounded-xl text-[8px] uppercase tracking-wider font-black transition-all border px-1",
                            paymentMethod === "cartao" ? "bg-brand-purple/20 border-brand-purple/50 text-white" : "bg-black/40 border-white/10 text-white/40 hover:bg-white/5"
                          )}
                        >
                          LINK DE PAGAMENTO
                        </button>
                      </div>

                      {paymentMethod === "cartao" && (
                        <div className="mt-4 pt-4 border-t border-white/5 animate-in fade-in slide-in-from-top-1">
                          <label className="text-[9px] uppercase tracking-[0.2em] text-white/30 mb-2 block ml-1">Parcelamento</label>
                          <select
                            value={installments}
                            onChange={(e) => setInstallments(Number(e.target.value))}
                            className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-3 text-[11px] text-white focus:outline-none focus:border-brand-purple transition-all"
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(num => (
                              <option key={num} value={num}>{num}x (Taxa: {creditCardFees[num].toFixed(2).replace('.', ',')}%)</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="p-5 bg-brand-orange/5 border border-brand-orange/20 rounded-3xl flex flex-col gap-3">
                      <h4 className="text-[10px] uppercase tracking-[0.3em] font-black text-white/30 mb-1">Nota do Pedido</h4>
                      <div className="flex justify-between items-center text-[11px] uppercase tracking-widest font-bold text-white/60">
                        <span>Produtos</span>
                        <span className="font-mono">
                          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(interestList.reduce((acc, item) => {
                            const p = products.find(prod => prod.id === item.productId);
                            return acc + (parsePrice(p?.price || "0") * item.quantity);
                          }, 0))}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[11px] uppercase tracking-widest font-bold text-white/60">
                        <span>Valor de Envio Único</span>
                        <div className="flex items-center gap-2">
                          {(shippingDiscount > 0 || freeShippingAllSite) && (
                            <span className="font-mono line-through opacity-40">R$ 20,00</span>
                          )}
                          <span className={cn("font-mono", (shippingDiscount > 0 || freeShippingAllSite) ? "text-green-500 font-black" : "")}>
                            {(shippingDiscount >= 20 || freeShippingAllSite) ? "GRÁTIS" : `R$ ${(20 - shippingDiscount).toFixed(2).replace('.', ',')}`}
                          </span>
                        </div>
                      </div>
                      {(() => {
                        const prodTotalRaw = interestList.reduce((acc, accItem) => {
                          const p = products.find(prod => prod.id === accItem.productId);
                          return acc + (parsePrice(p?.price || "0") * accItem.quantity);
                        }, 0);
                        
                        let disc = 0;
                        if (activeCouponType === "percentage") disc = prodTotalRaw * (productDiscount / 100);
                        else if (activeCouponType === "amount") disc = productDiscount;

                        const prodTotal = Math.max(0, prodTotalRaw - disc);
                        const shipTotal = Math.max(0, 20 - (freeShippingAllSite ? 20 : shippingDiscount));
                        const subtotal = prodTotal + shipTotal;

                        return (
                          <>
                            {disc > 0 && (
                              <div className="flex justify-between items-center text-[11px] uppercase tracking-widest font-bold text-green-500/80">
                                <span>Desconto Cupom</span>
                                <span className="font-mono">-{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(disc)}</span>
                              </div>
                            )}
                            {paymentMethod === "cartao" && (() => {
                              const taxPercentage = creditCardFees[installments];
                              const finalVal = subtotal * (1 + (taxPercentage / 100));
                              const taxVal = finalVal - subtotal;
                              return (
                                <>
                                  <div className="flex justify-between items-center text-[11px] uppercase tracking-widest font-bold text-white/30">
                                    <span>Subtotal</span>
                                    <span className="font-mono">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(subtotal)}</span>
                                  </div>
                                  <div className="flex justify-between items-center text-[11px] uppercase tracking-widest font-bold text-brand-purple/80">
                                    <span>Taxas do Cartão</span>
                                    <span className="font-mono">+{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(taxVal)}</span>
                                  </div>
                                </>
                              );
                            })()}
                          </>
                        );
                      })()}
                      <div className="h-[1px] bg-white/5 w-full my-1" />
                      <div className="flex justify-between items-center">
                        <span className="uppercase tracking-[0.3em] text-[12px] font-black text-brand-orange">Subtotal</span>
                        <span className="font-mono text-2xl font-black text-white">
                          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                            (() => {
                              const prodTotalRaw = interestList.reduce((acc, item) => {
                                const p = products.find(prod => prod.id === item.productId);
                                return acc + (parsePrice(p?.price || "0") * item.quantity);
                              }, 0);
                              
                              let disc = 0;
                              if (activeCouponType === "percentage") disc = prodTotalRaw * (productDiscount / 100);
                              else if (activeCouponType === "amount") disc = productDiscount;

                              const subtotBase = Math.max(0, prodTotalRaw - disc);
                              const shipping = Math.max(0, 20 - (freeShippingAllSite ? 20 : shippingDiscount));
                              const totalWithShipping = subtotBase + shipping;

                              if (paymentMethod === "cartao") {
                                const taxPercentage = creditCardFees[installments];
                                return totalWithShipping * (1 + (taxPercentage / 100));
                              }
                              return totalWithShipping;
                            })()
                          )}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ) : interestList.length === 0 && fidelityRewards.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center opacity-20">
                    <ShoppingBag className="w-16 h-16 mb-4" />
                    <p className="uppercase tracking-[0.3em] text-xs">Sua lista está vazia</p>
                  </div>
                ) : (
                  interestList.map((item, idx) => (
                    <motion.div
                      key={`${item.productId}-${item.flavor}`}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="group flex items-center justify-between bg-white/[0.01] border border-white/5 p-5 rounded-2xl"
                    >
                      <div className="flex items-center gap-4">
                        {products.find(p => p.id === item.productId)?.flavorImages?.[item.flavor] && (
                          <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/10 shrink-0">
                            <img 
                              src={products.find(p => p.id === item.productId)!.flavorImages![item.flavor]} 
                              alt={item.flavor} 
                              className="w-full h-full object-cover" 
                            />
                          </div>
                        )}
                        <div className="flex flex-col gap-1">
                          <span className="text-[8px] uppercase tracking-[0.4em] text-brand-purple font-bold">{item.productName}</span>
                          <span className="text-sm text-white font-light tracking-wide">{getFlavorWithEmoji(item.flavor)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center bg-white/5 border border-white/10 rounded-lg p-1">
                          <button
                            onClick={() => updateQuantity(item.productId, item.flavor, -1)}
                            className="w-6 h-6 flex items-center justify-center hover:bg-white/5 transition-colors rounded-md text-white/40 hover:text-white"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-xs font-black font-mono">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.productId, item.flavor, 1)}
                            className="w-6 h-6 flex items-center justify-center hover:bg-white/5 transition-colors rounded-md text-white/40 hover:text-white"
                          >
                            +
                          </button>
                        </div>
                        <button
                          onClick={() => removeItem(item.productId, item.flavor)}
                          className="opacity-0 group-hover:opacity-100 p-2 hover:text-red-500 transition-all ml-2"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}

                {/* Loyalty Reward Selection */}
                {checkoutStep === "cart" && fidelityEligible && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mt-12 p-6 rounded-3xl bg-gradient-to-br from-brand-orange/20 to-brand-purple/20 border border-brand-orange/30 relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                      <Star className="w-16 h-16 text-brand-orange" />
                    </div>
                    <div className="relative z-10">
                      <div className="flex items-center gap-3 mb-4">
                        <Star className="w-5 h-5 text-brand-orange animate-pulse" />
                        <h4 className="text-sm font-black uppercase tracking-widest text-white">
                          {(customerData?.loyaltyPoints || 0) >= 10 ? 'RESGATE O SEU FIDELIDADE!' : 'FIDELIDADE Liberado com este Pedido!'}
                        </h4>
                      </div>
                      <p className="text-[10px] text-white/60 uppercase tracking-[0.2em] mb-6 leading-relaxed">
                        Você tem direito a {String(availableTokens).padStart(2, '0')} produto(s) CORTESIA. <br />
                        <span className="text-brand-orange font-bold">POR ITEM: R${maxFidelityPrice.toFixed(2).replace('.', ',')}.</span>
                      </p>

                      <div className="space-y-4">
                        {[...Array(availableTokens)].map((_, i) => {
                          const reward = fidelityRewards[i];
                          return (
                            <div key={i} className="space-y-3 bg-black/20 p-4 rounded-2xl border border-white/5">
                              <label className="text-[10px] font-bold text-brand-orange uppercase tracking-widest">Cortesia {String(i + 1).padStart(2, '0')}</label>
                              <select
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-brand-orange transition-all"
                                value={reward?.productId || ""}
                                onChange={(e) => {
                                  const pId = e.target.value;
                                  const newRewards = [...fidelityRewards];
                                  if (!pId) {
                                    newRewards.splice(i, 1);
                                    setFidelityRewards(newRewards);
                                    return;
                                  }
                                  const p = products.find(prod => prod.id === pId);
                                  if (p) {
                                    const firstInStock = p.flavors.find(f => isFlavorInStock(p, f)) || p.flavors[0] || "";
                                    newRewards[i] = {
                                      productId: p.id,
                                      productName: p.name,
                                      flavor: normalizeFlavorName(firstInStock),
                                      quantity: 1
                                    };
                                    setFidelityRewards(newRewards);
                                  }
                                }}
                              >
                                <option value="">-- Escolher Produto Grátis --</option>
                                {products
                                  .filter(p => isProductInStock(p) && parsePrice(p.price || "0") <= maxFidelityPrice)
                                  .map(p => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} ({p.price})
                                    </option>
                                  ))
                                }
                              </select>

                              {reward && (
                                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                                  <label className="text-[8px] uppercase tracking-[0.4em] text-white/30 mb-2 block ml-2">Sabor da CORTESIA</label>
                                  <select
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-brand-orange transition-all"
                                    value={reward.flavor}
                                    onChange={(e) => {
                                      const newRewards = [...fidelityRewards];
                                      newRewards[i] = { ...reward, flavor: normalizeFlavorName(e.target.value) };
                                      setFidelityRewards(newRewards);
                                    }}
                                  >
                                    {products.find(p => p.id === reward.productId)?.flavors.filter(f => isFlavorInStock(products.find(p => p.id === reward.productId)!, f)).map(f => (
                                      <option key={f} value={f}>{getFlavorWithEmoji(f)}</option>
                                    ))}
                                  </select>
                                  <button
                                    onClick={() => {
                                      const newRewards = [...fidelityRewards];
                                      newRewards.splice(i, 1);
                                      setFidelityRewards(newRewards);
                                    }}
                                    className="w-full mt-4 text-[8px] uppercase tracking-widest text-white/20 hover:text-red-500 transition-colors"
                                  >
                                    ✕ Remover
                                  </button>
                                </motion.div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="p-8 border-t border-white/5 bg-black/40 backdrop-blur-md">
                <button
                  disabled={isSubmitting || (interestList.length === 0 && fidelityRewards.length === 0)}
                  onClick={finalizeConsultation}
                  className={cn(
                    "w-full group relative px-6 py-4 text-black overflow-hidden transition-all disabled:opacity-20 disabled:cursor-not-allowed shadow-2xl rounded-2xl",
                    fidelityRewards.length > 0 && interestList.length === 0
                      ? "bg-gradient-to-r from-brand-orange to-brand-purple text-white font-black"
                      : "bg-white hover:bg-brand-orange hover:text-white"
                  )}
                >
                  <div className="relative z-10 flex items-center justify-center gap-3">
                    {isSubmitting ? (
                      <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                    ) : (
                      <>
                        {fidelityRewards.length > 0 && interestList.length === 0 ? <AlertTriangle className="w-4 h-4 animate-pulse" /> : <MessageCircle className="w-4 h-4" />}
                        <span className="text-[10px] font-black uppercase tracking-[0.3em]">
                          {checkoutStep === "cart" ? "Finalizar Consulta" : checkoutStep === "delivery" ? "Próximo" : (fidelityRewards.length > 0 && interestList.length === 0 ? "Adicione um Produto para Resgatar" : "Confirmar e Enviar")}
                        </span>
                      </>
                    )}
                  </div>
                </button>
                <p className="text-center text-[8px] text-white/20 uppercase tracking-[0.2em] mt-4">
                  O contato será feito via WhatsApp conclusão do pedido
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* My Purchases Floating Button — TEMPORARILY HIDDEN */}
      {/* isClient && customerData && (
        <motion.button ... Minhas Compras ... />
      ) */}

      {/* My Purchases Drawer */}
      <AnimatePresence>
        {myPurchasesOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setMyPurchasesOpen(false); setWarrantyFormOpen(false); }}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[90]"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 left-0 h-full w-full max-w-lg bg-[#0a0a0a]/95 backdrop-blur-xl border-r border-white/10 z-[100] shadow-2xl flex flex-col"
            >
              {/* Header */}
              <div className="p-8 border-b border-white/5 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black text-white tracking-widest uppercase flex items-center gap-3">
                    <ShieldCheck className="w-5 h-5 text-brand-purple" />
                    {warrantyFormOpen ? 'Solicitar Garantia' : 'Minhas Compras'}
                  </h3>
                  <p className="text-[10px] text-white/30 uppercase tracking-[0.3em] mt-1">
                    {warrantyFormOpen ? 'Preencha os dados abaixo' : 'Histórico e garantia dos seus produtos'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (warrantyFormOpen) { setWarrantyFormOpen(false); setWarrantyFormItem(null); }
                    else setMyPurchasesOpen(false);
                  }}
                  className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors"
                >
                  {warrantyFormOpen ? <ChevronRight className="w-5 h-5 text-white rotate-180" /> : <X className="w-5 h-5 text-white" />}
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {warrantyFormOpen && warrantyFormItem ? (
                  /* WARRANTY FORM */
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6"
                  >
                    {/* Selected Product */}
                    <div className="p-4 bg-brand-purple/10 border border-brand-purple/20 rounded-2xl">
                      <p className="text-[8px] uppercase tracking-[0.4em] text-brand-purple font-black mb-1">Produto Selecionado</p>
                      <p className="text-sm text-white font-bold">{warrantyFormItem.productName}</p>
                      <p className="text-xs text-white/40">{getFlavorWithEmoji(warrantyFormItem.flavor)} • Pedido {warrantyFormItem.orderCode}</p>
                      <p className="text-[9px] text-brand-purple/60 mt-2 font-black uppercase tracking-widest">
                        📅 Compra: {warrantyFormItem.confirmedAt.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>

                    {/* Reason */}
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-2 font-bold">Motivo da Solicitação</label>
                      <select
                        value={warrantyReason}
                        onChange={(e) => setWarrantyReason(e.target.value as WarrantyReasonType)}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-sm focus:outline-none focus:border-brand-purple transition-colors appearance-none"
                      >
                        <option value="inicializacao" className="bg-[#111]">Erro de inicialização do Produto</option>
                        <option value="vazamento" className="bg-[#111]">Vazamento de Essência</option>
                        <option value="ativacao" className="bg-[#111]">Erro de Ativação/Vaporização indesejada</option>
                        <option value="energia" className="bg-[#111]">Queda Brusca de Energia e/ou Essência</option>
                        <option value="outro" className="bg-[#111]">Outro</option>
                      </select>
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-2 font-bold">Descrição do Problema</label>
                      <textarea
                        value={warrantyDescription}
                        onChange={(e) => setWarrantyDescription(e.target.value)}
                        placeholder="Descreva o que aconteceu com o produto..."
                        rows={4}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-sm focus:outline-none focus:border-brand-purple transition-colors resize-none"
                      />
                    </div>

                    <div className="space-y-4">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-2 font-bold">Mídias (Fotos/Vídeos - Max 15)</label>
                      <div className="flex flex-wrap gap-4">
                        {warrantyImages.map((b64, i) => {
                          const isVideo = b64.startsWith('data:video/');
                          return (
                            <div key={i} className="relative w-24 h-24 rounded-2xl overflow-hidden border border-white/10 group bg-white/5">
                              {isVideo ? (
                                <video src={b64} className="w-full h-full object-cover" controls={false} />
                              ) : (
                                <img src={b64} alt={`Mídia ${i + 1}`} className="w-full h-full object-cover" />
                              )}
                              <button
                                onClick={() => setWarrantyImages(prev => prev.filter((_, idx) => idx !== i))}
                                className="absolute inset-0 bg-red-500/80 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                              >
                                <X className="w-5 h-5 text-white" />
                              </button>
                              {isVideo && (
                                <div className="absolute top-1 right-1 p-0.5 bg-black/60 rounded text-[7px] text-white font-black uppercase">Vídeo</div>
                              )}
                            </div>
                          );
                        })}
                        {warrantyImages.length < 15 && (
                          <label className="w-24 h-24 rounded-2xl border-2 border-dashed border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-brand-purple/40 hover:bg-white/5 transition-all">
                            <Camera className="w-6 h-6 text-white/20 mb-2" />
                            <span className="text-[8px] text-white/20 uppercase font-bold tracking-widest">Adicionar</span>
                            <input
                              type="file"
                              accept="image/*,video/*"
                              multiple
                              className="hidden"
                              onChange={(e) => e.target.files && handleWarrantyImageUpload(e.target.files)}
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    {/* Phone */}
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-[0.3em] text-white/40 ml-2 font-bold">WhatsApp para Contato</label>
                      <input
                        type="tel"
                        value={formatPhone(warrantyPhone || customerData?.phone || '')}
                        onChange={(e) => setWarrantyPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                        placeholder="(00) 00000-0000"
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-white text-sm focus:outline-none focus:border-brand-purple transition-colors"
                      />
                    </div>

                    {/* Submit */}
                    <button
                      onClick={handleWarrantySubmit}
                      disabled={warrantySubmitting}
                      className="w-full py-4 bg-brand-purple text-white rounded-2xl font-black uppercase tracking-[0.3em] text-[10px] hover:bg-brand-purple/80 transition-all disabled:opacity-50 flex items-center justify-center gap-3 shadow-[0_0_30px_rgba(132,101,204,0.3)]"
                    >
                      {warrantySubmitting ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Enviar Solicitação
                        </>
                      )}
                    </button>
                  </motion.div>
                ) : (
                  /* ORDERS LIST */
                  <>
                    {customerOrders.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center opacity-30 py-20">
                        <Package className="w-16 h-16 mb-4" />
                        <p className="uppercase tracking-[0.3em] text-xs">Nenhuma compra encontrada</p>
                      </div>
                    ) : (
                      customerOrders.map(order => {
                        const confirmedDate = order.confirmedAt?.toDate() || order.timestamp?.toDate() || new Date();

                        return (
                          <motion.div
                            key={order.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden"
                          >
                            {/* Order Header */}
                            <div className="p-4 border-b border-white/5 flex items-center justify-between">
                              <div>
                                <p className="text-xs font-black text-brand-orange tracking-widest">{order.orderId}</p>
                                <p className="text-[9px] text-white/30 mt-0.5">
                                  {confirmedDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                                </p>
                              </div>
                              {order.status === 'pending' ? (
                                <div className="px-3 py-1 rounded-full text-[7px] uppercase tracking-widest font-black border bg-brand-orange/10 border-brand-orange/30 text-brand-orange animate-pulse">
                                  ⏳ Pagamento Pendente
                                </div>
                              ) : (() => {
                                const elig = getWarrantyEligibility(confirmedDate);
                                return (
                                  <div className={cn(
                                    "px-3 py-1 rounded-full text-[7px] uppercase tracking-widest font-black border",
                                    elig.color === 'green' ? "bg-green-500/10 border-green-500/30 text-green-400" :
                                      elig.color === 'yellow' ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-400" :
                                        "bg-red-500/10 border-red-500/30 text-red-400"
                                  )}>
                                    {elig.days}d — {elig.label}
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Order Items */}
                            <div className="p-4 space-y-3">
                              {order.items.map((item, idx) => {
                                const eligibility = getWarrantyEligibility(confirmedDate);
                                const existingClaim = customerClaims.find(c =>
                                  c.orderId === order.id && c.productName === item.productName && c.flavor === item.flavor
                                );

                                return (
                                  <div key={idx} className="flex items-center justify-between py-2 border-b border-white/[0.03] last:border-0">
                                    <div className="flex-1 min-w-0">
                                      <p className="text-[10px] text-white font-bold truncate">{item.productName}</p>
                                      <p className="text-[9px] text-white/30">{getFlavorWithEmoji(item.flavor)} • {item.quantity}x</p>
                                    </div>
                                    <div className="ml-3 flex-shrink-0">
                                      {existingClaim ? (
                                        <div className={cn(
                                          "px-2 py-1 rounded-lg text-[7px] uppercase tracking-wider font-black",
                                          existingClaim.status === 'aprovada' || existingClaim.status === 'produto_reenviado' ? "bg-green-500/10 text-green-400" :
                                            existingClaim.status === 'recusada' ? "bg-red-500/10 text-red-400" :
                                              "bg-brand-purple/10 text-brand-purple"
                                        )}>
                                          {existingClaim.status === 'solicitada' ? '⏳ Solicitada' :
                                            existingClaim.status === 'em_analise' ? '🔍 Em Análise' :
                                              existingClaim.status === 'aprovada' ? '✅ Aprovada' :
                                                existingClaim.status === 'recusada' ? '❌ Recusada' :
                                                  existingClaim.status === 'produto_reenviado' ? '📦 Reenviado' :
                                                    '✔️ Finalizada'}
                                        </div>
                                      ) : order.status === 'pending' ? (
                                        <div className="flex flex-col items-end gap-1">
                                          <span className="text-[7px] text-brand-orange/40 uppercase font-black">Link enviado</span>
                                          <Clock className="w-3 h-3 text-brand-orange/40" />
                                        </div>
                                      ) : eligibility.eligible ? (
                                        <button
                                          onClick={() => {
                                            setWarrantyFormItem({
                                              orderId: order.id,
                                              orderCode: order.orderId,
                                              productName: item.productName,
                                              flavor: item.flavor,
                                              quantity: item.quantity,
                                              confirmedAt: confirmedDate,
                                            });
                                            setWarrantyPhone(customerData?.phone || '');
                                            setWarrantyFormOpen(true);
                                          }}
                                          className="px-3 py-1.5 bg-brand-purple/10 border border-brand-purple/20 rounded-lg text-[8px] uppercase tracking-wider font-black text-brand-purple hover:bg-brand-purple/20 transition-colors"
                                        >
                                          Garantia
                                        </button>
                                      ) : (
                                        <span className="text-[8px] text-red-400/40 uppercase tracking-wider font-bold">Expirado</span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Token History Modal */}
      <AnimatePresence>
        {tokenHistoryOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTokenHistoryOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-[#0a0a0a] border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-white uppercase tracking-widest flex items-center gap-2">
                    <History className="w-5 h-5 text-brand-orange" />
                    Histórico de Tokens
                  </h3>
                  <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] mt-1">
                    Últimas adições à sua conta
                  </p>
                </div>
                <button
                  onClick={() => setTokenHistoryOpen(false)}
                  className="p-2 rounded-xl border border-white/10 text-white/40 hover:text-white hover:bg-white/5 transition-all w-10 h-10 flex items-center justify-center hover:rotate-90"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-3 custom-scrollbar flex-1">
                {(() => {
                  const history = getTokenHistory();
                  if (history.length === 0) {
                    return (
                      <div className="py-12 flex flex-col items-center justify-center opacity-30 text-center">
                        <History className="w-12 h-12 mb-3" />
                        <p className="text-[10px] uppercase font-bold tracking-widest">Nenhum token encontrado</p>
                      </div>
                    );
                  }
                  return history.map((item, idx) => (
                    <div key={idx} className="flex flex-col bg-white/[0.02] border border-white/5 p-4 rounded-2xl relative overflow-hidden transition-all hover:bg-white/[0.04]">
                      {item.type === 'externa' && (
                        <div className="absolute top-0 left-0 w-1 h-full bg-brand-purple" />
                      )}
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-brand-orange font-black text-[10px] tracking-widest">{item.num}</span>
                          <span className="text-[9px] uppercase tracking-widest text-white/30 font-black">
                            {item.date}
                          </span>
                        </div>
                        {item.type === 'externa' && (
                          <span className="text-[7px] bg-brand-purple/20 text-brand-purple px-2 py-0.5 rounded-md uppercase font-black tracking-widest">
                            Bônus Manual
                          </span>
                        )}
                      </div>
                      <p className="text-white text-[11px] font-bold leading-relaxed pr-4 uppercase tracking-tight">
                        {item.desc}
                      </p>
                    </div>
                  ));
                })()}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <section id="ignite" className="py-24 relative overflow-hidden font-sans border-b border-white/5">
        {/* Video Background */}
        <div className="absolute inset-0 z-0">
          <video
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
          >
            <source src="/ignite/ignitelogo.mp4" type="video/mp4" />
          </video>
          {/* Overlay to ensure readability */}
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[4px]" />
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-8 relative z-10">
          {/* VIP TOKEN CARD - EXCLUSIVE FOR CLIENTS */}
          {/* PUBLIC LOYALTY CARD - FOR VISITORS */}
          {!isClient && !isPending && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto mb-16 p-8 rounded-[2rem] bg-gradient-to-br from-brand-orange/10 via-brand-purple/5 to-transparent border border-white/5 backdrop-blur-xl relative overflow-hidden group"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Star className="w-20 h-20 text-white rotate-12" />
              </div>
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center mb-6 border border-white/10 group-hover:border-brand-orange/40 transition-colors shadow-2xl">
                  <Star className="w-6 h-6 text-brand-orange" />
                </div>
                <h4 className="text-sm font-black uppercase tracking-[0.4em] text-white mb-3">Programa 10 + 1 Grátis</h4>
                <p className="text-[10px] text-white/40 uppercase tracking-[0.3em] font-medium leading-relaxed max-w-sm">
                  Adicione <span className="text-brand-orange">10 ou mais produtos</span> em sua lista e ganhe instantaneamente um <span className="text-white">produto cortesia</span> da Medellin Real!
                </p>

                <div className="mt-8 flex flex-wrap justify-center gap-2 max-w-[200px] mx-auto">
                  {[...Array(10)].map((_, i) => (
                    <div key={i} className={cn(
                      "w-4 h-1.5 rounded-full",
                      i < (interestList.reduce((sum, item) => sum + item.quantity, 0) % 10) || interestList.reduce((sum, item) => sum + item.quantity, 0) >= 10
                        ? "bg-brand-orange"
                        : "bg-white/5"
                    )} />
                  ))}
                </div>
                <p className="mt-4 text-[8px] text-brand-orange/60 uppercase tracking-[0.5em] font-black">
                  {String(interestList.reduce((sum, item) => sum + item.quantity, 0)).padStart(2, '0')} / 10 Itens Selecionados
                </p>
              </div>
            </motion.div>
          )}

          {isPending && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto mb-16 p-8 rounded-[2rem] bg-brand-orange/5 border border-brand-orange/20 backdrop-blur-xl text-center"
            >
              <h4 className="text-xs font-black uppercase tracking-[0.3em] text-brand-orange mb-2">Conta em Análise</h4>
              <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] font-medium leading-relaxed">
                Seu acesso exclusivo ao programa de fidelidade está sendo preparado. <br />
                Em breve, seu Cartão VIP de Tokens será liberado!
              </p>
            </motion.div>
          )}

          {isClient && customerData && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto mb-16 p-1 rounded-[2.5rem] bg-gradient-to-br from-brand-orange/40 via-brand-purple/40 to-brand-orange/40 shadow-[0_0_50px_rgba(255,106,0,0.15)] group relative overflow-hidden"
            >
              <div className="bg-[#0c0c0c]/90 backdrop-blur-3xl rounded-[2.4rem] p-8 md:p-10 relative overflow-hidden">
                {/* Decorative Elements */}
                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
                  <Star className="w-32 h-32 text-white rotate-12" />
                </div>

                <div className="relative z-10">
                  <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="flex items-center gap-6">
                      <div className="w-16 h-16 rounded-3xl bg-brand-orange flex items-center justify-center shadow-[0_0_30px_rgba(255,106,0,0.3)]">
                        <Star className="w-8 h-8 text-white fill-white animate-pulse" />
                      </div>
                      <div>
                        <h4 className="text-xl font-black uppercase tracking-[0.3em] text-white">CARTÃO FIDELIDADE</h4>
                        <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] font-bold mt-1 leading-relaxed">
                          🌪 A cada 10 produtos adquiridos aqui na Medellin Real, o seu 11° produto sai de GRAÇA! <br />
                          <span className="text-[8px] opacity-50">* Valor de entrega não incluso.</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-center md:items-end">
                      <div className="text-4xl font-black text-white tracking-tighter flex items-baseline gap-1">
                        {String((customerData.loyaltyPoints || 0) + interestList.reduce((sum, item) => sum + item.quantity, 0)).padStart(2, '0')}
                        <span className="text-xs text-white/30 tracking-widest font-bold">/ 10</span>
                      </div>
                      <span className="text-[8px] uppercase tracking-[0.5em] text-brand-orange font-black mt-2">SEUS TOKENS:</span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-10 space-y-3">
                    <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(((customerData.loyaltyPoints || 0) + interestList.reduce((sum, item) => sum + item.quantity, 0)) % 10) * 10}%` }}
                        transition={{ duration: 1.5, ease: "easeOut" }}
                        className="h-full bg-gradient-to-r from-brand-orange to-brand-purple rounded-full shadow-[0_0_15px_rgba(255,106,0,0.5)]"
                      />
                    </div>
                    <p className="text-center text-[10px] text-white/50 uppercase tracking-[0.2em] font-medium leading-relaxed mt-4">
                      {Math.floor(((customerData.loyaltyPoints || 0) + interestList.reduce((sum, item) => sum + item.quantity, 0)) / 10) > 0
                        ? `🎉 Parabéns! Você atingiu ${Math.floor(((customerData.loyaltyPoints || 0) + interestList.reduce((sum, item) => sum + item.quantity, 0)) / 10) * 10} Tokens e tem ${Math.floor(((customerData.loyaltyPoints || 0) + interestList.reduce((sum, item) => sum + item.quantity, 0)) / 10)} produto(s) POR NOSSA CONTA!`
                        : `Faltam ${String(10 - (((customerData.loyaltyPoints || 0) + interestList.reduce((sum, item) => sum + item.quantity, 0)) % 10)).padStart(2, '0')} Tokens para o próximo resgate.`}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                      <button
                        onClick={() => setTokenHistoryOpen(true)}
                        className="w-full py-3 bg-white/[0.03] border border-white/5 rounded-2xl text-[9px] uppercase font-black tracking-widest text-white/60 hover:bg-white/10 hover:text-white transition-all flex items-center justify-center gap-2"
                      >
                        <History className="w-4 h-4 text-brand-orange" />
                        Histórico de Tokens
                      </button>
                      <button
                        onClick={() => setFidelityHowItWorksOpen(true)}
                        className="w-full py-3 bg-brand-orange/10 border border-brand-orange/20 rounded-2xl text-[9px] uppercase font-black tracking-widest text-brand-orange hover:bg-brand-orange hover:text-white transition-all flex items-center justify-center gap-2"
                      >
                        <PlayCircle className="w-4 h-4" />
                        Saiba Mais
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Promotion Banners - FULL WIDTH ON MOBILE / WIDE ON PC */}
        {banners.length > 0 && (
          <div className="max-w-6xl mx-auto px-0 md:px-8 mb-24 relative z-10 transition-all duration-700">
            <div className="grid grid-cols-1 gap-12 text-white">
              {banners.map((banner) => (
                <motion.div
                  key={banner.id}
                  initial={{ opacity: 0, scale: 0.98, y: 30 }}
                  whileInView={{ opacity: 1, scale: 1, y: 0 }}
                  viewport={{ once: true }}
                  whileHover={{ y: -10 }}
                  className="relative group cursor-pointer overflow-hidden rounded-none md:rounded-[4rem] border-y md:border border-white/10 shadow-[0_30px_60px_rgba(0,0,0,0.6)] transition-all duration-700 hover:shadow-[0_40px_100px_rgba(255,106,0,0.2)] hover:border-brand-orange/40"
                  onClick={() => {
                    if (banner.link) {
                      if (banner.link.startsWith('http')) {
                        window.open(banner.link, '_blank');
                      } else {
                        if (banner.link.startsWith('/#')) {
                          const id = banner.link.replace('/#', '');
                          scrollToSection(id);
                        } else {
                          window.location.href = banner.link;
                        }
                      }
                    }
                  }}
                >
                  <div className="aspect-[16/9] md:aspect-[21/7] w-full overflow-hidden">
                    <img
                      src={banner.imageUrl}
                      alt="Promoção"
                      className="w-full h-full object-cover transition-transform duration-[3000ms] group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/10 to-transparent opacity-80 group-hover:opacity-60 transition-opacity" />
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-8 md:p-16 flex flex-col md:flex-row items-start md:items-end justify-between z-20 gap-6">
                    <div className="max-w-full md:max-w-[75%]">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: 80 }}
                        transition={{ delay: 0.5, duration: 1 }}
                        className="h-[2.5px] bg-brand-orange mb-8 origin-left shadow-[0_0_20px_#FF6A00]"
                      />
                      <p className="text-sm md:text-base uppercase tracking-[0.8em] text-white font-black drop-shadow-2xl">
                        Oferta Exclusiva <span className="text-brand-orange">Medellin</span>
                      </p>
                    </div>
                    <motion.div
                      whileHover={{ scale: 1.1, backgroundColor: '#FF6A00' }}
                      whileTap={{ scale: 0.9 }}
                      className="bg-white/5 backdrop-blur-3xl text-white p-5 md:p-8 rounded-[2rem] md:rounded-[2.5rem] border border-white/20 shadow-2xl group-hover:bg-brand-orange group-hover:border-transparent transition-all duration-500"
                    >
                      <ChevronRight className="w-8 h-8" />
                    </motion.div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        <div className="max-w-4xl mx-auto px-4 md:px-8 relative z-10">
          {/* Header */}
          <div className="flex flex-col items-center mb-20 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="flex items-center gap-4 mb-4"
            >
              <div className="h-[1px] w-12 bg-brand-orange" />
              <span className="text-[10px] uppercase tracking-[0.5em] text-brand-orange font-bold">Catálogo Premium</span>
              <div className="h-[1px] w-12 bg-brand-orange" />
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              className="text-4xl md:text-6xl font-extrabold text-white tracking-[0.2em] uppercase"
            >
              Modelos Disponíveis
            </motion.h2>
            <p className="mt-6 text-white/40 text-xs uppercase tracking-[0.3em] font-light">
              Toque em um modelo para ver detalhadamente
            </p>
          </div>

          {/* Minimalist List */}
          <div className="space-y-1">
            {products.filter(isProductInStock).map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => scrollToSection(product.id)}
                whileHover={{ x: 10 }}
                className={cn(
                  "group cursor-pointer p-6 md:p-8 flex items-center justify-between transition-all rounded-xl border border-transparent",
                  activeId === product.id ? "bg-white/[0.05] border-white/10" : "hover:bg-white/[0.02]"
                )}
              >
                <div className="flex items-center gap-6 md:gap-10">
                  <span className="text-brand-orange/40 font-mono text-[10px] tracking-tighter w-4">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="flex flex-col">
                    <span className="text-[8px] uppercase tracking-[0.4em] text-white/30 mb-1 group-hover:text-brand-orange/60 transition-colors">
                      {product.brand}
                    </span>
                    <h4 className="text-lg md:text-2xl font-light text-white tracking-[0.1em] uppercase group-hover:text-white transition-colors">
                      {product.name}
                    </h4>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="hidden sm:block text-[9px] text-white/20 uppercase tracking-[0.2em] opacity-0 group-hover:opacity-100 transition-opacity">
                    Ver Detalhes
                  </div>
                  <div className={cn(
                    "w-10 h-10 rounded-full border border-white/10 flex items-center justify-center transition-all duration-500",
                    activeId === product.id ? "bg-brand-orange border-brand-orange shadow-[0_0_15px_rgba(255,106,0,0.4)]" : "group-hover:border-brand-orange/50"
                  )}>
                    <ChevronRight className={cn(
                      "w-4 h-4 text-white transition-transform",
                      activeId === product.id ? "rotate-90" : "group-hover:translate-x-1"
                    )} />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Detail Sections */}
      <div className="relative">
        {products.filter(isProductInStock).map((product, index) => {
          const currentFlavor = (lastSelectedFlavors[product.id] || "").toLowerCase();
          const isV400 = product.name.toUpperCase().includes("V400");
          const isProductSelected = activeId === product.id;

          // ── Pod Slide Media Logic ──
          let podMediaUrl: string | null = null;
          let podMediaKey = lastSelectedFlavors[product.id] || "default";
          const hasBanana = currentFlavor.includes("banana");
          const hasStrawberry = currentFlavor.includes("strawberry");
          const hasMango = currentFlavor.includes("mango");

          if (isMobileView) {
            // Mobile: Use animated video
            const selectedPodVideo = getPodSlideVideo(product.name, lastSelectedFlavors[product.id] || "");
            podMediaUrl = selectedPodVideo;
            
            // Only fallback to the first pod video if it's NOT a special V400 video combo
            if (!podMediaUrl && !(isV400 && hasMango) && !(isV400 && !hasMango && hasBanana && hasStrawberry)) {
              const fallbackPodVideo = getFirstPodVideo(product);
              podMediaUrl = fallbackPodVideo?.video || null;
              podMediaKey = lastSelectedFlavors[product.id] || fallbackPodVideo?.flavor || "default";
            } else {
              podMediaKey = lastSelectedFlavors[product.id] || "default";
            }
          } else {
            // Desktop: Use panoramic image
            const selectedPodImage = getPodSlideImage(product.name, lastSelectedFlavors[product.id] || "", false);
            podMediaUrl = selectedPodImage;
            
            // Only fallback if NOT a special V400 video combo
            if (!podMediaUrl && !(isV400 && hasMango) && !(isV400 && !hasMango && hasBanana && hasStrawberry)) {
              const fallbackPod = getFirstPodImage(product, false);
              podMediaUrl = fallbackPod?.image || null;
              podMediaKey = lastSelectedFlavors[product.id] || fallbackPod?.flavor || "default";
            } else {
              podMediaKey = lastSelectedFlavors[product.id] || "default";
            }
          }

          // V400 video fallback (only if no pod media)
          const isStrawberryMango = isV400 && hasMango && !podMediaUrl;
          const isStrawberryIce = isV400 && !hasMango && (hasBanana && hasStrawberry) && !podMediaUrl;

          return (
            <motion.section
              key={product.id}
              id={`product-${product.id}`}
              onViewportEnter={() => setActiveId(product.id)}
              viewport={{ amount: 0.3 }}
              className="min-h-[75vh] md:min-h-screen flex items-center justify-center relative overflow-hidden border-b border-white/5"
            >
              {/* RESGATAR CUPOM MDL4 Badge */}
              {(PROMO_CONFIG.active || freeShippingAllSite) && (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    setCouponRedeemMode(true);
                  }}
                  className="absolute top-4 left-4 md:top-8 md:left-8 z-30 cursor-pointer group/ship"
                >
                  <motion.div
                    initial={{ opacity: 0, x: -30, scale: 0.8 }}
                    whileInView={{ opacity: 1, x: 0, scale: 1 }}
                    transition={{ duration: 0.6, delay: 0.3 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    animate={couponRedeemMode ? { scale: [1, 1.08, 1], boxShadow: ["0 4px 20px rgba(255,106,0,0.5)", "0 6px 40px rgba(255,215,0,0.8)", "0 4px 20px rgba(255,106,0,0.5)"] } : {}}
                    className={cn(
                      "flex items-center gap-2 md:gap-3 backdrop-blur-md px-3.5 py-2 md:px-6 md:py-3 rounded-full border transition-all duration-300",
                      couponRedeemMode
                        ? "bg-gradient-to-r from-[#FFD700] to-[#FF8A00] text-black shadow-[0_4px_30px_rgba(255,215,0,0.7)] border-[#FFD700]/60 group-hover/ship:shadow-[0_6px_40px_rgba(255,215,0,0.9)]"
                        : "bg-gradient-to-r from-[#FF6A00] to-[#FF8A00] text-black shadow-[0_4px_20px_rgba(255,106,0,0.5)] border-white/30 group-hover/ship:shadow-[0_6px_30px_rgba(255,106,0,0.8)]"
                    )}
                  >
                    <Truck className="w-3.5 h-3.5 md:w-5 md:h-5 text-black" />
                    <span className="text-[11px] md:text-[13px] font-black uppercase tracking-[0.15em] md:tracking-[0.25em] text-black">
                      {couponRedeemMode ? "👇 ESCOLHA SEU ITEM" : "🎟️ RESGATAR CUPOM MDL4"}
                    </span>
                  </motion.div>
                </div>
              )}
              {/* Background: Pod Slide Image / Video / Gradient */}
              <div className="absolute inset-0 z-0">
                <AnimatePresence mode="wait">
                  {isMobileView && podMediaUrl ? (
                    <motion.div
                      key={`pod-slide-video-${product.id}-${podMediaKey}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1 }}
                      className="absolute inset-0 flex items-end justify-center z-10"
                    >
                      <video
                        src={podMediaUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover object-center scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/60" />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/20 via-transparent to-black/20" />
                    </motion.div>
                  ) : !isMobileView && podMediaUrl ? (
                    <motion.div
                      key={`pod-slide-${product.id}-${podMediaKey}`}
                      initial={{ x: "100%", opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      exit={{ x: "-30%", opacity: 0 }}
                      transition={{ 
                        x: { duration: 1.4, ease: [0.16, 1, 0.3, 1] },
                        opacity: { duration: 0.8 }
                      }}
                      className="absolute inset-0 flex items-stretch justify-center"
                    >
                      <img
                        src={podMediaUrl}
                        alt={`${product.name} - ${podMediaKey}`}
                        className="w-full h-full object-cover object-center scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/50" />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/40 to-black/40" />
                    </motion.div>
                  ) : isStrawberryIce ? (
                    <motion.div
                      key="strawberry-ice-video"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1 }}
                      className="absolute inset-0"
                    >
                      <video
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover opacity-100 scale-125 md:scale-100"
                      >
                        <source src="/Ignite Mix V400/Banana Ice & Strawberry Ice.mp4" type="video/mp4" />
                      </video>
                      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/20" />
                    </motion.div>
                  ) : isStrawberryMango ? (
                    <motion.div
                      key="strawberry-mango-video"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1 }}
                      className="absolute inset-0"
                    >
                      <video
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover opacity-100 scale-125 md:scale-100"
                      >
                        <source src="/Ignite Mix V400/Strawberry Mango ice.mp4" type="video/mp4" />
                      </video>
                      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/20" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="default-bg"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 0.2 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1 }}
                      className="absolute inset-0"
                    >
                      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-brand-purple/5 to-transparent" />
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-purple/10 rounded-full blur-[120px] animate-pulse" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="max-w-5xl mx-auto px-6 relative z-10 w-full">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  viewport={{ once: true, margin: "-100px" }}
                  className="relative z-10 text-center py-12 md:py-20"
                >
                  <div className="flex flex-col items-center gap-6 mb-12">
                    <motion.span
                      initial={{ opacity: 0, scale: 0.8 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      className="text-brand-orange font-mono text-sm tracking-[0.5em] uppercase"
                    >
                      {product.brand} • 0{index + 1}
                    </motion.span>
                    <div className="h-[1px] w-24 bg-white/10" />
                  </div>

                  <h3 className="text-4xl md:text-7xl lg:text-8xl font-black text-white tracking-tighter uppercase mb-6 md:mb-10 leading-tight">
                    {product.name}
                  </h3>

                  <p className="text-white/50 text-sm md:text-xl font-light leading-relaxed mb-10 md:mb-16 max-w-2xl mx-auto italic uppercase">
                    "{product.description}"
                  </p>

                  <div className="flex flex-wrap justify-center gap-6 md:gap-12 mb-10 md:mb-20">
                    <div className="flex flex-col items-center gap-3" translate="no">
                      <Wind className="w-6 h-6 text-brand-purple" />
                      <p className="text-[10px] uppercase tracking-[0.3em] text-white/30">Capacidade</p>
                      <p className="text-white font-bold tracking-widest">{product.puffs}</p>
                    </div>
                    <div className="flex flex-col items-center gap-3">
                      <Battery className="w-6 h-6 text-brand-orange" />
                      <p className="text-[10px] uppercase tracking-[0.3em] text-white/30">Bateria</p>
                      <p className="text-white font-bold tracking-widest">{product.battery}</p>
                    </div>
                    <div className="flex flex-col items-center gap-3">
                      <Droplets className="w-6 h-6 text-brand-purple" />
                      <p className="text-[10px] uppercase tracking-[0.3em] text-white/30">Premium</p>
                      <p className="text-white font-bold tracking-widest">Original</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-12">
                    {/* Flavors Section - Visual Showcase */}
                    <div className="w-full">
                      <div className="flex flex-col items-center mb-10">
                        <p className="text-[10px] uppercase tracking-[0.5em] text-brand-orange font-bold mb-4">Sabores Disponíveis</p>
                        <div className="h-[1px] w-12 bg-brand-orange/30" />
                        {interestList.filter(i => i.productId === product.id).length > 0 && (
                          <motion.p
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-4 text-xs text-white font-light tracking-widest uppercase"
                          >
                            Selecionados: <span className="text-brand-orange font-bold">{interestList.filter(i => i.productId === product.id).length} sabores</span>
                          </motion.p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-6 justify-center max-w-3xl mx-auto">
                        {Array.from(new Set([
                           ...product.flavors, 
                           ...Object.keys(product.flavorStock || {}).filter(f => (product.flavorStock?.[f] || 0) > 0)
                        ])).filter(f => isFlavorInStock(product, f)).map((flavor, fIndex) => {
                          const isSelected = interestList.some(item => item.productId === product.id && item.flavor === flavor);
                          return (
                            <motion.div
                              key={flavor}
                              initial={{ opacity: 0, y: 20 }}
                              whileInView={{ opacity: 1, y: 0 }}
                              transition={{ delay: Math.min(fIndex * 0.08, 0.4) }}
                              onClick={() => toggleFlavor(product.id, product.name, flavor)}
                              whileHover={window.innerWidth > 768 ? { y: -6, scale: 1.02 } : {}}
                              whileTap={{ scale: 0.96 }}
                              className={cn(
                                "relative flex flex-col items-center p-4 md:p-5 rounded-2xl md:rounded-[2rem] backdrop-blur-sm border transition-all duration-300 shadow-lg cursor-pointer group/flavor active:scale-95",
                                isSelected
                                  ? "bg-brand-orange/10 border-brand-orange/40 shadow-[0_0_20px_rgba(255,106,0,0.1)]"
                                  : "bg-white/[0.01] border-white/5 hover:bg-white/[0.03]"
                              )}
                            >
                              {/* Tiny Cupom MDL4 Badge */}
                              {(freeShippingAllSite || PROMO_CONFIG.active) && (
                                <div className={cn(
                                  "absolute top-2 right-2 text-[9px] md:text-[10px] font-black uppercase px-2 py-0.5 rounded-full tracking-widest",
                                  couponRedeemMode
                                    ? "bg-[#FFD700]/20 text-[#FFD700] border border-[#FFD700]/40 animate-pulse"
                                    : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                )}>
                                  {couponRedeemMode ? "🎟️ SELECIONAR" : "CUPOM MDL4"}
                                </div>
                              )}
                              {/* Compact icon + label layout */}
                              <div className="flex items-center justify-center w-10 h-10 rounded-xl mb-3 relative overflow-hidden">
                                <div className={cn(
                                  "absolute inset-0 rounded-xl transition-opacity duration-300",
                                  isSelected ? "bg-brand-orange/10 opacity-80" : "bg-white/5 opacity-40"
                                )} />
                                {product.flavorImages?.[flavor] ? (
                                  <img 
                                    src={product.flavorImages[flavor]} 
                                    alt={flavor} 
                                    className={cn(
                                      "w-full h-full object-cover relative z-10 transition-all duration-500",
                                      isSelected ? "scale-110" : "scale-100 group-hover/flavor:scale-110"
                                    )} 
                                  />
                                ) : (
                                  <div className={cn(
                                    "relative z-10 transition-all duration-500 flex items-center justify-center",
                                    isSelected ? "scale-125 opacity-100" : "scale-100 opacity-40 group-hover/flavor:opacity-70"
                                  )}>
                                    {(() => {
                                      const textWithEmoji = getFlavorWithEmoji(flavor);
                                      // Extract all leading emojis (including those separated by spaces)
                                      const emojiMatch = textWithEmoji.match(/^[\p{Extended_Pictographic}\s]+/u);
                                      const emojisOnly = emojiMatch ? emojiMatch[0].replace(/\s/g, '') : "";
                                      const isEmoji = emojisOnly.length > 0;
                                      
                                      if (isEmoji) {
                                        const emojisArray = Array.from(emojisOnly);
                                        const emojiCount = emojisArray.length;
                                        return (
                                          <div className="relative z-10 flex items-center justify-center gap-0.5">
                                            {emojisArray.map((emoji, i) => (
                                              <span 
                                                key={i} 
                                                className={cn(
                                                  "drop-shadow-[0_0_8px_rgba(255,255,255,0.2)] select-none leading-none",
                                                  emojiCount > 2 ? "text-[10px] md:text-[12px]" : 
                                                  emojiCount > 1 ? "text-base md:text-lg" : "text-lg md:text-xl"
                                                )}
                                              >
                                                {emoji}
                                              </span>
                                            ))}
                                          </div>
                                        );
                                      }
                                      
                                      return (
                                        <Droplets className={cn(
                                          "w-5 h-5 transition-all duration-300",
                                          isSelected ? "text-brand-orange" : "text-white/30"
                                        )} />
                                      );
                                    })()}
                                  </div>
                                )}
                              </div>

                              <span className={cn(
                                "text-[9px] md:text-[10px] font-bold text-center leading-snug tracking-[0.08em] uppercase transition-colors",
                                isSelected ? "text-white" : "text-white/50"
                              )}>
                                {getFlavorWithEmoji(flavor)}
                              </span>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-center gap-3">
                      {product.features.map(feature => (
                        <span key={feature} className="px-5 py-2 rounded-full bg-white/5 border border-white/10 text-[9px] uppercase tracking-[0.2em] text-white/50">
                          {feature}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-col items-center gap-4 mt-8">
                      {(isClient || isAdmin) ? (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="flex flex-col items-center"
                        >
                          <span className="text-[10px] uppercase tracking-[0.4em] text-white/30 mb-2">Valor Exclusivo</span>
                          <span className="text-4xl md:text-5xl font-black text-brand-orange tracking-tighter">
                            {product.price || "Consulte-nos"}
                          </span>
                        </motion.div>
                      ) : (
                        <div className="flex flex-col items-center gap-6 p-10 rounded-3xl bg-white/[0.01] border border-white/5 backdrop-blur-sm max-w-sm w-full mx-auto">
                          <p className="text-[11px] uppercase tracking-[0.4em] text-white/30 font-bold text-center leading-relaxed">
                            {isBlocked || isPending ? (isBlocked ? "Acesso Bloqueado" : "Aguardando Liberação") : "Valor disponível para usuarios cadastrados"}
                          </p>
                          {!user && (
                            <div className="flex flex-col gap-4 w-full">
                              <Link
                                to="/login"
                                className="w-full px-8 py-5 bg-white text-black text-[10px] font-black uppercase tracking-[0.3em] hover:bg-brand-orange hover:text-white transition-all rounded-2xl text-center"
                              >
                                Fazer Login
                              </Link>
                              <button
                                onClick={() => openWhatsAppSingle(product.name, product.id)}
                                className="w-full px-8 py-5 border border-white/10 text-white text-[10px] font-black uppercase tracking-[0.2em] hover:bg-white/5 transition-all rounded-2xl"
                              >
                                Solicitar orçamento no WhatsApp
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {(isClient || isAdmin) && (
                      <button
                        onClick={() => openWhatsAppSingle(product.name, product.id)}
                        className="group/btn relative px-12 py-6 bg-white text-black overflow-hidden transition-all hover:bg-brand-orange hover:text-white mt-8 shadow-[0_0_40px_rgba(255,106,0,0.2)]"
                      >
                        <div className="relative z-10 flex items-center gap-6">
                          <span className="text-xs font-black uppercase tracking-[0.4em]">Falar no WhatsApp</span>
                          <ChevronRight className="w-5 h-5 group-hover/btn:translate-x-2 transition-transform" />
                        </div>
                        <div className="absolute inset-0 bg-brand-purple translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-in-out" />
                      </button>
                    )}
                  </div>
                </motion.div>
              </div>

              {/* Decorative Side Text */}
              <div className="absolute left-12 top-1/2 -translate-y-1/2 hidden xl:block">
                <p className="writing-mode-vertical text-[10px] uppercase tracking-[1em] text-white/10 rotate-180">
                  Medellin Real Exclusive
                </p>
              </div>
              <div className="absolute right-12 top-1/2 -translate-y-1/2 hidden xl:block">
                <p className="writing-mode-vertical text-[10px] uppercase tracking-[1em] text-white/10">
                  {product.name}
                </p>
              </div>
            </motion.section>
          );
        })}
      </div>

      {/* How it Works / Video Modal */}
      <AnimatePresence>
        {fidelityHowItWorksOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFidelityHowItWorksOpen(false)}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 50 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative z-10 w-full max-w-[300px] h-[600px] bg-zinc-900 rounded-[3.5rem] border-[10px] border-zinc-800 shadow-[0_0_100px_rgba(255,106,0,0.3)] overflow-hidden"
            >
              {/* iPhone-style Dynamic Island */}
              <div className="absolute top-4 left-1/2 -translate-x-1/2 w-24 h-7 bg-black rounded-full z-40 flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-blue-500/20 mr-2" />
                <div className="w-8 h-1 rounded-full bg-zinc-800" />
              </div>

              {/* Speaker / Notch detail */}
              <div className="absolute top-[1.1rem] left-1/2 -translate-x-1/2 w-10 h-1 bg-white/5 rounded-full z-40" />

              {/* Side Buttons (Visual Only) */}
              <div className="absolute left-[-11px] top-24 w-[3px] h-12 bg-zinc-800 rounded-r-lg z-0" />
              <div className="absolute left-[-11px] top-40 w-[3px] h-12 bg-zinc-800 rounded-r-lg z-0" />
              <div className="absolute right-[-11px] top-32 w-[3px] h-16 bg-zinc-800 rounded-l-lg z-0" />

              <div className="w-full h-full bg-black relative">
                {/* Top Controls Overlay */}
                <div className="absolute top-14 left-0 right-0 px-6 flex justify-between items-center z-30">
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
                    <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
                  </div>
                  <button
                    onClick={() => setFidelityHowItWorksOpen(false)}
                    className="w-8 h-8 rounded-full bg-white/5 backdrop-blur-md border border-white/10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Video Player Content Area */}
                <div className="w-full h-full bg-gradient-to-b from-zinc-900 via-black to-zinc-950 flex flex-col items-center justify-center p-8 text-center relative">
                  {/* Glassmorphism Background Pattern */}
                  <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-64 h-64 bg-brand-orange/10 rounded-full blur-[80px] pointer-events-none" />
                  <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-64 h-64 bg-brand-purple/10 rounded-full blur-[80px] pointer-events-none" />

                  <div className="relative z-10">
                    <div className="w-20 h-20 rounded-full bg-brand-orange/10 flex items-center justify-center mb-8 border border-brand-orange/20 mx-auto group cursor-pointer hover:bg-brand-orange/20 transition-all">
                      <PlayCircle className="w-10 h-10 text-brand-orange animate-pulse group-hover:scale-110 transition-transform" />
                    </div>
                    
                    <h3 className="text-lg font-black text-white uppercase tracking-[0.2em] mb-4">Medellin Real</h3>
                    <p className="text-[10px] text-white/30 uppercase tracking-[0.3em] leading-relaxed mb-8">
                      Descubra como funciona <br />
                      nosso Programa de Fidelidade
                    </p>

                    <div className="space-y-3">
                      <div className="h-[2px] w-12 bg-brand-orange/50 mx-auto rounded-full" />
                      <p className="text-[8px] text-brand-orange uppercase font-black tracking-widest opacity-60">Vídeo Explicativo</p>
                    </div>
                  </div>

                  {/* 
                     DICA PARA O USUÁRIO:
                     Cole seu código de vídeo aqui dentro. 
                     Se o vídeo for vertical (formato Reels/TikTok), ele ficará perfeito neste celular.
                  */}
                </div>

                {/* Bottom Home Indicator */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-32 h-1 bg-white/20 rounded-full z-40" />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
