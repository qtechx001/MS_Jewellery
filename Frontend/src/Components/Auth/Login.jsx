import { useState, useContext } from "react";
import api from "../../api";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../../PrivateRouter/AuthContext";
import { toast } from "react-hot-toast";
import { GoogleLogin } from "@react-oauth/google";
import { jwtDecode } from "jwt-decode";
import { Eye, EyeOff, Home } from "lucide-react";
import { Link } from "react-router-dom";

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
      const decoded = jwtDecode(credentialResponse.credential);
      const googleUser = {
        name: decoded.name,
        email: decoded.email,
        picture: decoded.picture,
        googleId: decoded.sub
      };
      const res = await api.post("/auth/google-login", googleUser);
      login(res.data.user, res.data.token);
      toast.success("Google Login Successful!");
      navigate("/");
    } catch (error) {
      console.error("Google Login Error:", error);
      toast.error(error.response?.data?.message || error.message || "Google Login Failed");
    }
  };

  return (
    <div className="relative flex min-h-screen w-full overflow-x-clip bg-surface-canvas font-sans selection:bg-brand-orange selection:text-brand-blue-dark">

      {/* Background Accents */}
      <div className="pointer-events-none absolute right-0 top-0 h-[600px] w-[600px] rounded-full bg-brand-blue/10 blur-[100px]" />
      <div className="pointer-events-none absolute bottom-0 right-[20%] h-[400px] w-[400px] rounded-full bg-brand-orange/10 blur-[80px]" />

      <svg width="0" height="0" className="absolute">
        <defs>
          <clipPath id="sCurve" clipPathUnits="objectBoundingBox">
            <path d="M 0 0 L 0.92 0 C 1 0.35, 0.9 0.7, 0.65 1 L 0 1 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* LEFT IMAGE */}
      <div className="hidden lg:block lg:w-5/12 relative min-h-screen z-20 drop-shadow-[20px_0_30px_rgba(0,0,0,0.15)]">
        <div
          className="absolute inset-0 z-10 h-full w-[101.5%] bg-gradient-to-b from-brand-blue-dark via-brand-blue to-brand-blue-dark"
          style={{ clipPath: 'url(#sCurve)' }}
        />
        <div
          className="absolute inset-0 bg-black w-full h-full z-20"
          style={{ clipPath: 'url(#sCurve)' }}
        >
          <img
            src="/images/loginbanner.png"
            alt="Login banner"
            className="h-full w-full object-cover object-[72%_center] opacity-90 transition-transform duration-1000 hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-brand-blue-dark/95 via-brand-blue-dark/35 to-transparent" />
          <div className="absolute bottom-44 left-12 xl:left-16 text-white z-30">
            <h1 className="text-4xl xl:text-5xl font-serif mb-4 leading-tight drop-shadow-2xl text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-300">
              Timeless Gold<br />Lasting Elegance
            </h1>
            <p className="text-gray-200 text-sm max-w-[260px] font-light tracking-wide drop-shadow-md">
              Discover beautifully crafted gold jewellery for life's most meaningful moments.
            </p>
            <div className="flex items-center gap-3 mt-6">
              <div className="h-[2px] w-10 bg-gradient-to-r from-brand-orange to-transparent" />
              <span className="text-sm text-brand-orange drop-shadow-lg">✦</span>
              <div className="h-[2px] w-10 bg-gradient-to-l from-brand-orange to-transparent" />
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT FORM */}
      <div className="w-full lg:w-7/12 min-h-screen flex flex-col justify-center px-6 py-10 sm:px-16 lg:px-24 relative z-10">
        <div className="mx-auto w-full max-w-md rounded-3xl border border-brand-blue/15 bg-white/85 p-4 shadow-[0_20px_60px_rgba(10,41,66,0.12)] backdrop-blur-2xl sm:p-6">

          {/* Logo & Header */}
          <div className="text-center mb-5">
            <div className="mb-2 flex justify-center">
              <img
                src="/images/MS_Jewel.png"
                alt="MS Jewellery"
                className="h-24 w-36 rounded-xl bg-white p-2 object-contain shadow-sm"
              />
            </div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-brand-blue-dark">A little more sparkle, every day</p>
            <h3 className="mb-1 font-serif text-xl text-brand-blue-dark">Welcome Back</h3>
            <p className="text-sm text-[var(--text-muted)]">Sign in to explore jewellery made for every occasion.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Email/Mobile */}
            <div>
              <label className="mb-1.5 ml-1 block text-sm font-semibold tracking-wide text-brand-blue-dark">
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
                  className="w-full rounded-xl border border-surface-border bg-white p-3.5 pl-12 text-sm font-medium text-brand-blue-dark outline-none transition-all focus:border-brand-blue-dark focus:ring-2 focus:ring-brand-orange/20"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="mb-1.5 ml-1 block text-sm font-semibold tracking-wide text-brand-blue-dark">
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
                  className="w-full rounded-xl border border-surface-border bg-white p-3.5 pl-12 pr-12 text-sm font-medium text-brand-blue-dark outline-none transition-all focus:border-brand-blue-dark focus:ring-2 focus:ring-brand-orange/20"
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
                <span className="text-sm text-[var(--text-muted)] transition-colors group-hover:text-brand-blue-dark">Remember Me</span>
              </label>
              <a href="#" className="text-sm font-semibold text-brand-orange-dark transition-colors hover:text-brand-blue-dark hover:underline">
                Forgot Password?
              </a>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              className="group relative flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl border border-brand-orange/70 bg-brand-blue-dark py-3.5 font-semibold text-brand-orange-light shadow-lg transition-all hover:-translate-y-0.5 hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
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
            <div className="flex justify-center w-full [&>div]:w-full [&>div]:flex [&>div]:justify-center hover:scale-[1.02] transition-transform">
              <GoogleLogin
                onSuccess={handleSuccess}
                onError={() => console.log("Login Failed")}
                type="standard"
                theme="outline"
                size="large"
                shape="rectangular"
                width="320"
                logo_alignment="center"
              />
            </div>

            <div className="flex justify-center">
              <Link to="/" className="inline-flex items-center gap-2 rounded-xl border border-brand-orange/60 bg-white px-4 py-2 text-sm font-semibold text-brand-blue-dark shadow-sm transition hover:bg-brand-orange-light/20 focus:outline-none focus:ring-2 focus:ring-brand-orange/30">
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
      </div>

    </div>

  );
}

export default Login;
