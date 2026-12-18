import { ShoppingBag, Star, Camera, Shield, Zap, Sparkles, ArrowRight, Crown, Copy, CheckCircle2, Wallet, Info } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/contexts/LanguageContext";
import { copyText } from "@/lib/clipboard";

type PaymentAmount = "$0.99" | "$2.49" | "$6.99";

export default function Store() {
  const { t: translate, isRTL } = useTranslation();
  const t = (key: string) => translate(key);
  const [, setLocation] = useLocation();
  const { user, refresh: mutateAuth } = useAuth();
  const [payMethod, setPayMethod] = useState<'money' | 'credits'>('money');
  
  // Payment Modal State
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{ type: 'vip' | 'stars', amount: number, price: PaymentAmount } | null>(null);
  const [cryptoMethod, setCryptoMethod] = useState<'binance_pay' | 'usdt_trc20'>('binance_pay');
  const [txId, setTxId] = useState('');
  const [copied, setCopied] = useState(false);

  const queryParams = new URLSearchParams(window.location.search);
  const fromChat = queryParams.get('from') === 'chat';

  const { data: payConfig } = trpc.system.getPaymentConfig.useQuery();

  const handleBack = () => {
    // Go back through the browser history instead of pushing another route.
    // Pushing "/" here made the Store page reappear when the user pressed
    // the browser back button on mobile.
    if (window.history.length > 1) {
      if (fromChat) {
        sessionStorage.setItem('chat_auto_start', 'true');
      }
      window.history.back();
      return;
    }

    // Direct visits to /store have no in-app page to return to.
    setLocation(fromChat ? '/chat' : '/');
  };

  /* ── mutations ─────────────────────────────────────────────────── */
  const submitPaymentMutation = trpc.gifts.submitPaymentRequest.useMutation({
    onSuccess: () => {
      toast.success(isRTL
        ? '📨 تم إرسال طلبك! سيتم التفعيل خلال 24 ساعة بعد التحقق.'
        : '📨 Request submitted! Features will be activated within 24h after review.');
      setShowPayModal(false);
      setTxId('');
    },
    onError: (e) => toast.error(`${t('store.payment_modal.error_msg')}: ${e.message}`),
  });

  const upgradeWithCreditsMutation = trpc.gifts.upgradeWithCredits.useMutation({
    onSuccess: () => {
      toast.success(isRTL ? "🎉 مرحباً بك في Premium! تم خصم 50,000 نقطة." : "🎉 Welcome to Premium! 50,000 points deducted.");
      mutateAuth();
    },
    onError: (e) => toast.error(e.message),
  });

  /* ── data ──────────────────────────────────────────────────────── */
  const creditsQuery = trpc.gifts.getBalance.useQuery(undefined, { enabled: !!user });
  const userCredits  = creditsQuery.data?.credits ?? 0;
  const isPremium    = !!(user as any)?.isPremium;
  const PREMIUM_COST = 50000;
  const canAfford    = userCredits >= PREMIUM_COST;

  const starPackages: Array<{ amount: number; price: PaymentAmount; label: string; popular?: boolean }> = [
    { amount: 5000,  price: "$0.99",  label: t('store.stars_pack_1') },
    { amount: 15000, price: "$2.49",  label: t('store.stars_pack_2'), popular: true },
    { amount: 50000, price: "$6.99",  label: t('store.stars_pack_3') },
  ];

  const premiumFeatures = [
    { title: t('store.features.cam'),       icon: <Camera      className="w-5 h-5 text-blue-500"   /> },
    { title: t('store.features.filters'),   icon: <Sparkles    className="w-5 h-5 text-purple-500" /> },
    { title: t('store.features.badge'),     icon: <Star        className="w-5 h-5 text-yellow-500" /> },
    { title: t('store.features.points'),    icon: <Zap         className="w-5 h-5 text-orange-500" /> },
    { title: t('store.features.shield'),    icon: <Shield      className="w-5 h-5 text-green-500"  /> },
    { title: t('store.features.priority'),  icon: <ArrowRight  className="w-5 h-5 text-indigo-500" /> },
  ];

  const vipPlans: Array<{ price: PaymentAmount; label: string; popular: boolean }> = [
    { price: '$0.99', label: isRTL ? 'شهر' : '1 Month', popular: false },
    { price: '$2.49', label: isRTL ? '3 أشهر' : '3 Months', popular: true },
    { price: '$6.99', label: isRTL ? 'سنة' : '1 Year', popular: false },
  ];

  const copyToClipboard = async (text: string) => {
    const ok = await copyText(text);
    if (!ok) {
      toast.error('تعذّر النسخ على هذا المتصفح');
      return;
    }
    setCopied(true);
    toast.success(t('store.payment_modal.copy_success'));
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePayClick = (item: { type: 'vip' | 'stars', amount: number, price: PaymentAmount }) => {
    setSelectedItem(item);
    setShowPayModal(true);
  };

  const handleSubmitPayment = () => {
    if (!txId.trim()) {
      toast.error(
      cryptoMethod === 'usdt_trc20'
        ? (isRTL ? 'يرجى إدخال رقم التحويل (Hash)' : 'Please enter the transaction hash')
        : (isRTL ? 'يرجى إدخال رقم طلب Binance Pay' : 'Please enter Binance Pay Order ID')
    );
      return;
    }
    if (!selectedItem) return;

    submitPaymentMutation.mutate({
      amount: selectedItem.price,
      method: cryptoMethod,
      transactionId: txId,
      itemType: selectedItem.type,
      itemAmount: selectedItem.type === 'stars' ? selectedItem.amount : undefined
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />

      <main className="flex-grow container mx-auto px-4 py-10">
        <div className="mb-8 flex justify-start">
          <button
            type="button"
            onClick={handleBack}
            aria-label={t('common.back')}
            className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-purple-200 bg-white px-2.5 py-2 text-sm font-extrabold text-purple-700 shadow-[0_5px_16px_rgba(124,58,237,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-300 hover:shadow-[0_8px_22px_rgba(124,58,237,0.2)] active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:ring-offset-2"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-purple-600 via-fuchsia-600 to-pink-500 text-white shadow-md shadow-purple-300/50 transition-transform duration-200 group-hover:-translate-x-0.5">
              <ArrowRight className={`h-4 w-4 ${isRTL ? 'rotate-180' : ''}`} />
            </span>
            <span className="px-1">{t('common.back')}</span>
          </button>
        </div>

        <div className="text-center mb-10">
          <Badge className="mb-3 px-3 py-1 bg-purple-100 text-purple-700 hover:bg-purple-100 border-none">
            {t('store.exclusive')}
          </Badge>
          <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center justify-center gap-2">
            <ShoppingBag className="w-8 h-8 text-purple-600" />
            {t('store.title')}
          </h1>
          <p className="text-gray-500 text-sm max-w-xl mx-auto">
            {t('store.desc')}
          </p>
        </div>

        <div className="max-w-2xl mx-auto mb-12">
          <div className="relative overflow-hidden rounded-3xl border-2 border-purple-400 shadow-2xl shadow-purple-200 bg-white">
            <div className="absolute top-0 left-0 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white px-5 py-1.5 rounded-br-2xl font-black text-sm flex items-center gap-1">
              <Crown className="w-3.5 h-3.5" /> {t('store.vip_badge')}
            </div>

            <div className="p-6 pt-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-fuchsia-600 flex items-center justify-center shadow-lg">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-gray-900">{t('store.vip_title')}</h2>
                  <p className="text-gray-400 text-xs">{t('store.vip_desc')}</p>
                </div>
                {isPremium && (
                  <span className="mr-auto bg-green-100 text-green-700 text-xs font-bold px-3 py-1 rounded-full">
                    ✓ {t('store.current_sub')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 mb-7">
                {premiumFeatures.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2.5">
                    {f.icon}
                    <span className="text-gray-700 text-sm font-medium">{f.title}</span>
                  </div>
                ))}
              </div>

              {!isPremium && (
                <>
                  <div className="mb-5 flex gap-2 rounded-full border border-blue-200 bg-blue-50 p-1 dark:border-blue-900 dark:bg-blue-950/30">
                    <button
                      onClick={() => setPayMethod('money')}
                      className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-bold transition-all ${
                        payMethod === 'money' ? 'bg-blue-600 text-white shadow-sm shadow-blue-950/15' : 'text-blue-700 hover:bg-blue-100 dark:text-blue-200 dark:hover:bg-blue-900/50'
                      }`}
                    >
                      {t('store.digital_pay')}
                    </button>
                    <button
                      onClick={() => setPayMethod('credits')}
                      className={`flex-1 flex items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-bold transition-all ${
                        payMethod === 'credits' ? 'bg-amber-500 text-amber-950 shadow-sm shadow-amber-950/10' : 'text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/30'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" /> {t('store.my_points')}
                    </button>
                  </div>

                  {payMethod === 'money' && (
                    <div className="space-y-3">
                      <p className="text-center text-xs text-gray-400 mb-2">
                        {isRTL ? 'اختر باقة الاشتراك' : 'Choose a subscription plan'}
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {vipPlans.map((plan) => (
                          <button
                            key={plan.price}
                            onClick={() => handlePayClick({ type: 'vip', amount: 0, price: plan.price })}
                            className={`relative flex flex-col items-center gap-1 py-3 px-2 rounded-2xl border-2 transition-all hover:scale-[1.03] active:scale-95 ${
                              plan.popular
                                ? 'border-violet-500 bg-gradient-to-br from-violet-100 to-fuchsia-50 shadow-sm shadow-violet-200'
                                : 'border-blue-200 bg-blue-50/80 hover:border-blue-400 hover:bg-blue-100/80'
                            }`}
                          >
                            {plan.popular && (
                              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-purple-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap">
                                {isRTL ? '🔥 الأشهر' : '🔥 Popular'}
                              </span>
                            )}
                            <span className="text-lg font-black text-gray-900">{plan.price}</span>
                            <span className="text-[10px] text-gray-500 font-semibold">{plan.label}</span>
                            <span className="text-[9px] text-purple-500 font-bold flex items-center gap-0.5">
                              <Sparkles className="w-2.5 h-2.5" /> VIP
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {payMethod === 'credits' && (
                    <div className="space-y-4">
                      <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-bold text-gray-700">{t('store.balance')}</span>
                          <span className={`text-base font-black ${canAfford ? 'text-green-600' : 'text-red-500'}`}>
                            <Zap className="w-3.5 h-3.5 inline mb-0.5 mr-0.5" />
                            {userCredits} / {PREMIUM_COST}
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
                          <div
                            className={`h-2.5 rounded-full transition-all duration-700 ${canAfford ? 'bg-green-500' : 'bg-yellow-400'}`}
                            style={{ width: `${Math.min(100, (userCredits / PREMIUM_COST) * 100)}%` }}
                          />
                        </div>
                        {!canAfford && (
                          <p className="text-xs text-gray-400 mt-1.5">
                            {t('store.need_more')} <span className="font-bold text-yellow-600">{PREMIUM_COST - userCredits} {t('store.points_extra')}</span> — {t('store.collect_daily')}
                          </p>
                        )}
                      </div>

                      <Button
                        onClick={() => upgradeWithCreditsMutation.mutate()}
                        disabled={!canAfford || upgradeWithCreditsMutation.isPending}
                        className={`w-full font-black py-6 text-base rounded-2xl shadow-lg transition-all gap-2 ${
                          canAfford ? 'bg-gradient-to-r from-amber-400 to-orange-500 hover:brightness-105 text-amber-950 shadow-amber-200' : 'bg-amber-100 text-amber-700 cursor-not-allowed'
                        }`}
                      >
                        {upgradeWithCreditsMutation.isPending ? t('store.deducting') : canAfford ? t('store.points_btn') : `${t('store.insufficient_balance')} (${userCredits}/${PREMIUM_COST})`}
                      </Button>
                    </div>
                  )}
                </>
              )}

              {isPremium && (
                <div className="text-center py-4 bg-green-50 rounded-2xl border border-green-200">
                  <p className="text-green-700 font-black text-base">✨ {t('store.already_premium')}</p>
                  <p className="text-green-500 text-xs mt-1">{t('store.enjoy_features')}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto">
          <h2 className="text-xl font-bold text-gray-800 mb-5 text-center flex items-center justify-center gap-2">
            <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
            {t('store.stars_recharge')}
          </h2>
          <div className="grid sm:grid-cols-3 gap-5">
            {starPackages.map((pkg, i) => (
              <Card key={i} className={`relative overflow-hidden border-2 transition-all hover:scale-[1.02] hover:shadow-lg ${pkg.popular ? 'border-yellow-400 shadow-md' : 'border-gray-200'}`}>
                {pkg.popular && (
                  <div className="absolute top-0 right-0 bg-yellow-400 text-gray-900 px-3 py-1 rounded-bl-xl font-black text-[10px] uppercase">
                    {t('store.most_popular')}
                  </div>
                )}
                <CardHeader className="text-center pb-2 pt-8">
                  <div className="mx-auto w-11 h-11 bg-yellow-50 rounded-full flex items-center justify-center mb-2">
                    <Star className="w-6 h-6 text-yellow-500 fill-yellow-500" />
                  </div>
                  <CardTitle className="text-2xl font-black">{pkg.amount} {t('store.stars_count')}</CardTitle>
                  <CardDescription className="font-bold text-purple-600">{pkg.label}</CardDescription>
                </CardHeader>
                <CardContent className="text-center">
                  <div className="text-3xl font-black text-gray-900">{pkg.price}</div>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="gift"
                    onClick={() => handlePayClick({ type: 'stars', amount: pkg.amount, price: pkg.price })}
                    className="w-full font-bold"
                  >
                    {t('store.buy_now')}
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      </main>

      <Footer />

      <Dialog open={showPayModal} onOpenChange={setShowPayModal}>
        <DialogContent className="sm:max-w-md max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-3xl border-none bg-gray-900 text-white p-0">
          <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-5 py-5 text-center">
            <div className="mx-auto w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-2 shadow-xl border border-white/30">
              <Wallet className="w-7 h-7 text-white" />
            </div>
            <DialogTitle className="text-xl font-black text-white mb-1">{t('store.pay_modal_title')}</DialogTitle>
            <DialogDescription className="text-white/80 text-sm">
            {isRTL
              ? 'أرسل المبلغ على العنوان أدناه ثم أرسل رقم التحويل للمراجعة والتفعيل'
              : 'Send the amount to the address below, then submit your transaction ID for review & activation'}
          </DialogDescription>
          </div>

          <div className="p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 bg-white/5 p-3 rounded-2xl border border-white/10">
              <div className="text-center border-r border-white/10">
                <p className="text-white/40 text-[10px] uppercase font-bold mb-1">{t('store.product')}</p>
                <p className="text-sm font-bold">{selectedItem?.type === 'vip' ? t('store.vip_title') : `${selectedItem?.amount} ${t('store.stars_count')}`}</p>
              </div>
              <div className="text-center">
                <p className="text-white/40 text-[10px] uppercase font-bold mb-1">{t('store.amount')}</p>
                <p className="text-lg font-black text-pink-400">{selectedItem?.price}</p>
              </div>
            </div>

            <div className="flex gap-2 p-1 bg-white/5 rounded-2xl border border-white/10">
              <button
                onClick={() => setCryptoMethod('usdt_trc20')}
                  className={`flex-1 flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold transition-all ${
                  cryptoMethod === 'usdt_trc20' ? 'bg-emerald-700 text-white shadow-sm' : 'bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/20'
                }`}
              >
                USDT (TRC20) <span className="w-5 h-5 bg-green-500 text-white rounded-full flex items-center justify-center text-[10px]">T</span>
              </button>
              <button
                onClick={() => setCryptoMethod('binance_pay')}
                  className={`flex-1 flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold transition-all ${
                  cryptoMethod === 'binance_pay' ? 'bg-amber-500 text-amber-950 shadow-sm' : 'bg-amber-500/10 text-amber-100 hover:bg-amber-500/20'
                }`}
              >
                Binance Pay <span className="w-5 h-5 bg-yellow-500 text-white rounded-full flex items-center justify-center text-[10px]">B</span>
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <Label className="text-xs font-bold text-white/60 uppercase tracking-wider">
                  {cryptoMethod === 'binance_pay' ? 'Binance Pay ID' : 'USDT Wallet (TRC20)'}
                </Label>
              </div>
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-2xl blur group-hover:blur-md transition-all" />
                <div className="relative flex items-center bg-gray-800 border border-white/10 rounded-2xl p-1">
                  <div
                    className={`flex-1 px-4 py-3 font-mono text-sm text-white/90 truncate ${
                      cryptoMethod === 'binance_pay' ? 'select-none' : ''
                    }`}
                    onCopy={cryptoMethod === 'binance_pay' ? (event) => event.preventDefault() : undefined}
                    onContextMenu={cryptoMethod === 'binance_pay' ? (event) => event.preventDefault() : undefined}
                  >
                    {cryptoMethod === 'binance_pay' ? (payConfig?.binancePayId || '813764011') : (payConfig?.usdtTrc20Address || 'Txxxxxxxxxxxxxxxxxxxxxxxxx')}
                  </div>
                  {cryptoMethod !== 'binance_pay' && (
                    <button
                      onClick={() => copyToClipboard(payConfig?.usdtTrc20Address || 'Txxxxxxxxxxxxxxxxxxxxxxxxx')}
                      className="rounded-full bg-blue-500/15 p-2.5 text-blue-100 transition-colors hover:bg-blue-500/25"
                    >
                      {copied ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-yellow-500/80 italic px-1">
                * {isRTL ? 'يرجى تحويل المبلغ الموضح أعلاه بدقة لضمان سرعة التفعيل.' : 'Please transfer the exact amount shown above for fast activation.'}
              </p>
            </div>

            <div className="space-y-2 pt-0">
              <Label className="text-xs font-bold text-white/60 uppercase tracking-wider flex items-center gap-1.5">
                {cryptoMethod === 'usdt_trc20'
                  ? (isRTL ? 'رقم التحويل (Transaction Hash)' : 'Transaction Hash (TxID)')
                  : (isRTL ? 'رقم طلب Binance Pay (Order ID)' : 'Binance Pay Order ID')}
              </Label>
              <Input
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
                placeholder={cryptoMethod === 'usdt_trc20'
                  ? (isRTL ? 'مثال: abc123def456...' : 'e.g. abc123def456...')
                  : (isRTL ? 'مثال: 123456789' : 'e.g. 123456789')}
                className="h-11 bg-gray-800 border-white/10 rounded-xl px-4 py-2 text-white placeholder:text-white/20 focus:border-purple-500 transition-all"
              />
            </div>
          </div>

          <DialogFooter className="p-4 pt-0">
            <Button
              variant="chat"
              onClick={handleSubmitPayment}
              disabled={submitPaymentMutation.isPending}
              className="w-full py-4 text-base font-black shadow-sm"
            >
              {submitPaymentMutation.isPending
                ? (isRTL ? '⏳ جاري الإرسال...' : '⏳ Submitting...')
                : (isRTL ? '📨 إرسال طلب الدفع' : '📨 Submit Payment Request')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
