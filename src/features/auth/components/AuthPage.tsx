import React, { useState } from 'react';
import { useApp } from '../../demo/context/AppContext';
import { Eye, EyeOff, ThumbsUp, Heart } from 'lucide-react';

/** Ảnh ghép bên trái kiểu trang đăng nhập Facebook: ảnh thật + vài mẩu UI nổi. */
const HeroCollage: React.FC = () => (
  <div
    className="relative hidden sm:block h-[380px] mt-8 select-none"
    aria-hidden="true"
  >
    {/* Ảnh chính */}
    <img
      src="/auth/study-library.jpg"
      alt=""
      className="absolute left-0 top-10 w-[62%] h-[290px] object-cover rounded-2xl shadow-lg"
    />
    {/* Ảnh phải trên */}
    <img
      src="/auth/study-cafe.jpg"
      alt=""
      className="absolute right-0 top-0 w-[44%] h-[190px] object-cover rounded-2xl shadow-lg ring-4 ring-fb-canvas"
    />
    {/* Ảnh phải dưới */}
    <img
      src="/auth/friends.jpg"
      alt=""
      className="absolute right-[8%] bottom-0 w-[32%] h-[170px] object-cover object-bottom rounded-2xl shadow-lg ring-4 ring-fb-canvas"
    />

    {/* Bình luận nổi */}
    <div className="absolute left-[38%] top-0 max-w-[210px] bg-fb-card rounded-2xl rounded-bl-sm px-3 py-2 shadow-lg">
      <p className="text-[13px] font-semibold text-fb-text leading-4">
        Minh Anh
      </p>
      <p className="text-[13px] text-fb-text leading-[18px]">
        Câu 5 đáp án C mới đúng chứ nhỉ? 🤔
      </p>
    </div>

    {/* Thông báo nổi */}
    <div className="absolute left-4 bottom-2 w-[270px] bg-fb-card rounded-xl p-2.5 shadow-xl flex items-center gap-2.5">
      <div className="relative shrink-0">
        <img
          src="/auth/study-cafe.jpg"
          alt=""
          className="w-11 h-11 rounded-full object-cover object-[50%_30%]"
        />
        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-fb-blue flex items-center justify-center ring-2 ring-fb-card">
          <ThumbsUp className="w-2.5 h-2.5 text-white fill-white" />
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-[13px] text-fb-text leading-[17px]">
          <span className="font-semibold">Thu Hà</span> và 24 người khác đã
          thích câu hỏi của bạn.
        </p>
        <p className="text-xs text-fb-blue font-semibold mt-0.5">2 phút</p>
      </div>
    </div>

    {/* Reaction pill */}
    <div className="absolute right-[42%] bottom-[120px] bg-fb-card rounded-full pl-1 pr-2.5 py-1 shadow-lg flex items-center gap-1.5">
      <span className="flex -space-x-1">
        <span className="w-5 h-5 rounded-full bg-fb-blue flex items-center justify-center ring-2 ring-fb-card">
          <ThumbsUp className="w-2.5 h-2.5 text-white fill-white" />
        </span>
        <span className="w-5 h-5 rounded-full bg-fb-danger flex items-center justify-center ring-2 ring-fb-card">
          <Heart className="w-2.5 h-2.5 text-white fill-white" />
        </span>
      </span>
      <span className="text-[13px] text-fb-text-2">1,2K</span>
    </div>
  </div>
);

export const AuthPage: React.FC = () => {
  const { loginWithCredentials } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!email.trim() || !password) {
      setLoginError('Vui lòng nhập đầy đủ email tài khoản và mật khẩu.');
      return;
    }
    setLoginError('');
    setIsSubmitting(true);
    try {
      await loginWithCredentials(email, password);
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : 'Đăng nhập thất bại.',
      );
      setPassword('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass = `w-full h-[52px] px-4 rounded-md border bg-fb-card text-[17px] text-fb-text placeholder:text-fb-text-3 transition focus:outline-hidden focus:ring-2 ${
    loginError
      ? 'border-fb-danger focus:ring-fb-danger/25'
      : 'border-fb-divider focus:border-fb-blue focus:ring-fb-blue/20'
  }`;

  return (
    <div className="min-h-screen bg-fb-canvas text-fb-text flex flex-col selection:bg-fb-blue/30">
      <main className="flex-1 flex items-center">
        <div className="w-full max-w-[1000px] mx-auto px-4 py-10 lg:py-0">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-10 lg:gap-16">
            {/* ================= CỘT TRÁI: BRAND HERO ================= */}
            <section className="lg:flex-1 lg:max-w-[540px] text-center lg:text-left">
              <h1 className="text-[44px] sm:text-[60px] leading-none font-extrabold text-fb-blue tracking-tight">
                UniSocial
              </h1>
              <p className="mt-4 text-xl sm:text-[28px] lg:text-2xl lg:whitespace-nowrap leading-snug sm:leading-8 text-fb-text font-normal">
                Học cùng bạn bè, đóng góp cùng thầy cô.
              </p>

              <HeroCollage />
            </section>

            {/* ================= CỘT PHẢI: FORM ĐĂNG NHẬP ================= */}
            <section className="w-full max-w-[396px] mx-auto lg:mx-0 shrink-0">
              <div className="bg-fb-card rounded-lg p-4 pb-6 shadow-[0_2px_4px_rgba(0,0,0,0.1),0_8px_16px_rgba(0,0,0,0.1)]">
                <form
                  onSubmit={handleLoginSubmit}
                  className="space-y-3"
                  noValidate
                >
                  <div>
                    <label htmlFor="login-email" className="sr-only">
                      Email tài khoản
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="username"
                      autoFocus
                      placeholder="Email tài khoản trường"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setLoginError('');
                      }}
                      aria-invalid={Boolean(loginError)}
                      className={inputClass}
                    />
                  </div>

                  <div className="relative">
                    <label htmlFor="login-password" className="sr-only">
                      Mật khẩu
                    </label>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Mật khẩu"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setLoginError('');
                      }}
                      aria-invalid={Boolean(loginError)}
                      className={`${inputClass} pr-12`}
                    />
                    {password && (
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={
                          showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-fb-text-2 hover:bg-fb-hover transition cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    )}
                  </div>

                  {loginError && (
                    <p
                      role="alert"
                      className="rounded-md border border-fb-danger/30 bg-fb-danger-soft px-3 py-2 text-sm text-fb-danger"
                    >
                      {loginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-12 bg-fb-blue hover:bg-fb-blue-hover disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xl rounded-md transition cursor-pointer"
                  >
                    {isSubmitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                  </button>
                </form>

                <div className="border-t border-fb-divider my-5" />

                <p className="text-center text-[13px] text-fb-text-2 leading-5 px-2">
                  Tài khoản được nhà trường cấp cho{' '}
                  <span className="font-semibold text-fb-text">Sinh viên</span>{' '}
                  và{' '}
                  <span className="font-semibold text-fb-text">Giảng viên</span>
                  . Chưa có tài khoản? Liên hệ phòng đào tạo.
                </p>
              </div>

              <p className="text-center text-sm text-fb-text mt-7">
                <span className="font-bold">Đóng góp câu hỏi</span> — cùng xây
                dựng ngân hàng đề cho khóa sau.
              </p>
            </section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-fb-card border-t border-fb-divider">
        <div className="max-w-[1000px] mx-auto px-4 py-5 text-xs text-fb-text-2 text-center">
          UniSocial © 2026 · Mạng xã hội học tập & Ngân hàng đề thi Đại học
        </div>
      </footer>
    </div>
  );
};
