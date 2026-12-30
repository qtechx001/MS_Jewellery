import { useState, useContext } from "react";
import api from "../../api";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import { toast } from "react-hot-toast";
import { GoogleLogin } from "@react-oauth/google";
import { Eye, EyeOff, Home } from "lucide-react";
import { Link } from "react-router-dom";
import AuthLayout from "./AuthLayout";

function Login() {
  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/auth/login", form);
      login(res.data.user, res.data.token);
      toast.success("Login successful!");
      if (res.data.user.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/");
      }
    } catch (error) {
      console.error("Login Error:", error);
      toast.error(error.response?.data?.message || "Login failed");
    }
  };

  const handleSuccess = async (credentialResponse) => {
    try {
      const res = await api.post("/auth/google-login", {
        credential: credentialResponse?.credential
      });
      login(res.data.user, res.data.token);
      toast.success("Google Login Successful!");
      navigate(res.data.user.role === "admin" ? "/admin" : "/");
    } catch (error) {
      console.error("Google Login Error:", error);
      toast.error(error.response?.data?.message || error.message || "Google Login Failed");
    }
  };

  return (
    <AuthLayout
      image="/images/loginbanner.png"
      imageAlt="Gold jewellery with diamonds"
      title={<>Timeless gold.<br />Made for your moments.</>}
      description="Sign in to discover beautifully crafted jewellery and keep your favourites close."
    >
      <div className="mx-auto w-full min-w-0 max-w-sm rounded-3xl border border-brand-blue/15 bg-white/90 p-4 shadow-[0_24px_70px_rgba(10,41,66,0.14)] backdrop-blur-2xl sm:max-w-md sm:p-5 lg:max-w-xl lg:p-7">

          {/* Logo & Header */}
          <div className="mb-4 text-center sm:mb-5">
            <div className="mb-1.5 flex justify-center sm:mb-2">
              <img
                src="/images/MS_Jewel.png"
                alt="MS Jewellery"
                className="h-16 w-24 rounded-xl bg-white p-1.5 object-contain shadow-sm sm:h-20 sm:w-28 sm:p-2 lg:h-24 lg:w-36"
              />
            </div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-blue-dark sm:mb-4 sm:text-xs sm:tracking-[0.2em]">A little more sparkle, every day</p>
            <h3 className="mb-1 font-serif text-lg text-brand-blue-dark sm:text-xl">Welcome Back</h3>
            <p className="text-xs text-[var(--text-muted)] sm:text-sm">Sign in to explore jewellery made for every occasion.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">

            {/* Email/Mobile */}
            <div>
              <label className="mb-1 ml-1 block text-xs font-semibold tracking-wide text-brand-blue-dark sm:mb-1.5 sm:text-sm">
                Email / Mobile Number
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-[var(--text-muted)] transition-colors group-focus-within:text-brand-blue-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <input
                  name="identifier"
                  type="text"
                  placeholder="Enter your email or mobile number"
                  onChange={handleChange}
                  className="w-full rounded-xl border border-surface-border bg-white p-3 pl-12 text-sm font-medium text-brand-blue-dark outline-none transition-all focus:border-brand-blue-dark focus:ring-2 focus:ring-brand-orange/20 sm:p-3.5 sm:pl-12"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="mb-1 ml-1 block text-xs font-semibold tracking-wide text-brand-blue-dark sm:mb-1.5 sm:text-sm">
                Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-[var(--text-muted)] transition-colors group-focus-within:text-brand-blue-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Enter your password"
                  onChange={handleChange}
                  className="w-full rounded-xl border border-surface-border bg-white p-3 pl-12 pr-12 text-sm font-medium text-brand-blue-dark outline-none transition-all focus:border-brand-blue-dark focus:ring-2 focus:ring-brand-orange/20 sm:p-3.5 sm:pl-12 sm:pr-12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--text-muted)] transition-colors hover:text-brand-orange"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Remember & Forgot */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input type="checkbox" className="h-4 w-4 rounded border-surface-border accent-brand-blue-dark" />
                <span className="text-xs text-[var(--text-muted)] transition-colors group-hover:text-brand-blue-dark sm:text-sm">Remember Me</span>
              </label>
              <a href="#" className="text-xs font-semibold text-brand-orange-dark transition-colors hover:text-brand-blue-dark hover:underline sm:text-sm">
                Forgot Password?
              </a>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              className="group relative flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl border border-brand-orange/70 bg-brand-blue-dark py-3 text-sm font-semibold text-brand-orange-light shadow-lg transition-all hover:-translate-y-0.5 hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark sm:py-3.5 sm:text-base"
            >
              <span className="relative z-10 flex items-center gap-2 tracking-wide">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                Secure Login
              </span>
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
            </button>

            {/* OR */}
            <div className="flex items-center gap-4 my-1">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-brand-blue/20 to-brand-blue/20"></div>
              <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">OR</span>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent via-brand-blue/20 to-brand-blue/20"></div>
            </div>

            {/* Google Login */}
            <div className="auth-google-button flex w-full min-w-0 justify-center overflow-hidden transition-transform hover:scale-[1.02] [&>div]:flex [&>div]:justify-center">
              <GoogleLogin
                onSuccess={handleSuccess}
                onError={() => toast.error("Google sign-in failed. Please try again.")}
                type="standard"
                theme="outline"
                size="large"
                shape="rectangular"
                width="320"
                logo_alignment="center"
              />
            </div>

            <div className="flex justify-center">
              <Link to="/" className="inline-flex items-center gap-2 rounded-xl border border-brand-orange/60 bg-white px-3 py-1.5 text-xs font-semibold text-brand-blue-dark shadow-sm transition hover:bg-brand-orange-light/20 focus:outline-none focus:ring-2 focus:ring-brand-orange/30 sm:px-4 sm:py-2 sm:text-sm">
                <Home size={16} aria-hidden="true" /> Home
              </Link>
            </div>

            {/* Register Link */}
            <p className="text-center text-sm text-[var(--text-muted)]">
              Don't have an account?{" "}
              <Link to="/register" className="font-bold text-brand-orange-dark transition-all hover:underline">
                Register Now
              </Link>
            </p>

          </form>
      </div>
    </AuthLayout>
  );
}

export default Login;
