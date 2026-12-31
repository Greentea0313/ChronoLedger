"use client"

import { useEffect, useRef, useState } from "react"
import type { FormEvent, MouseEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/lib/auth-context"
import { isOffline } from "@/lib/offline-guard"
import { requestPasswordResetCode, resetPassword, type RecoveryClient } from "@/lib/password-reset"
import { createRecoveryClient } from "@/lib/supabase/client"

const OFFLINE_MESSAGE = "오프라인 상태에서는 비밀번호를 재설정할 수 없습니다. 연결이 복구된 후 다시 시도해 주세요."
const CODE_SENT_MESSAGE = "가입된 이메일이면 인증번호를 보냈습니다. 메일이 보이지 않으면 스팸함도 확인해 주세요."

type Step = "request" | "reset" | "done"

export default function ResetPasswordPage() {
  const router = useRouter()
  const { user, isLoading } = useAuth()
  const [step, setStep] = useState<Step>("request")
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [passwordConfirm, setPasswordConfirm] = useState("")
  const [codeUsed, setCodeUsed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [messageIsError, setMessageIsError] = useState(false)
  // Holds the recovery session between a spent code and a retried password.
  const recoveryClientRef = useRef<RecoveryClient | null>(null)

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/dashboard")
    }
  }, [user, isLoading, router])

  const showMessage = (text: string, isError: boolean) => {
    setMessage(text)
    setMessageIsError(isError)
  }

  const goToStep = (next: Step) => {
    setStep(next)
    setCode("")
    setCodeUsed(false)
    recoveryClientRef.current = null
  }

  const sendCode = async () => {
    if (isOffline()) {
      showMessage(OFFLINE_MESSAGE, true)
      return
    }
    setLoading(true)
    showMessage("", false)
    try {
      const error = await requestPasswordResetCode(email.trim())
      if (error) {
        showMessage(error, true)
        return
      }
      goToStep("reset")
      showMessage(CODE_SENT_MESSAGE, false)
    } catch {
      showMessage("인증번호를 보내지 못했습니다. 잠시 후 다시 시도해 주세요.", true)
    } finally {
      setLoading(false)
    }
  }

  const handleRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendCode()
  }

  const handleHaveCode = (event: MouseEvent<HTMLButtonElement>) => {
    // The code is checked together with the email, so step 2 needs a valid one as well.
    if (!event.currentTarget.form?.reportValidity()) return
    goToStep("reset")
    showMessage("", false)
  }

  const handleReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (password !== passwordConfirm) {
      showMessage("새 비밀번호가 서로 다릅니다.", true)
      return
    }
    if (isOffline()) {
      showMessage(OFFLINE_MESSAGE, true)
      return
    }
    setLoading(true)
    showMessage("", false)
    try {
      recoveryClientRef.current ??= createRecoveryClient()
      const result = await resetPassword(recoveryClientRef.current, {
        email: email.trim(),
        code: code.replace(/\s/g, ""),
        password,
        codeUsed,
      })
      if (result.status === "error") {
        setCodeUsed(result.codeUsed)
        showMessage(result.message, true)
        return
      }
      goToStep("done")
      setPassword("")
      setPasswordConfirm("")
    } catch {
      showMessage("비밀번호를 바꾸지 못했습니다. 잠시 후 다시 시도해 주세요.", true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div data-theme="dark" className="flex min-h-screen items-center justify-center bg-app p-4 text-content md:p-6">
      <Card className="w-full max-w-md shadow-modal">
        <CardHeader className="space-y-1 pb-2 pt-8">
          <CardTitle className="text-center text-[28px] font-bold text-primary">비밀번호 재설정</CardTitle>
          {step === "request" && (
            <p className="text-center text-sm text-content-muted">가입한 이메일로 인증번호를 보내 드립니다.</p>
          )}
          {step === "reset" && (
            <p className="break-all text-center text-sm text-content-muted">{email.trim()}</p>
          )}
        </CardHeader>
        <CardContent className="space-y-6 pb-8">
          {step === "request" && (
            <form className="space-y-4" onSubmit={handleRequest}>
              <div className="space-y-2">
                <label htmlFor="reset-email" className="text-sm font-medium text-content">이메일</label>
                <Input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className="h-12"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Button type="submit" size="lg" className="w-full font-bold" disabled={loading}>
                  인증번호 받기
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-content-secondary"
                  onClick={handleHaveCode}
                  disabled={loading}
                >
                  이미 인증번호를 받았어요
                </Button>
              </div>
              <p className="text-center text-sm text-content-muted">
                Google로 가입했다면 재설정 없이 로그인 화면에서 Google 계정으로 로그인할 수 있습니다.
              </p>
            </form>
          )}

          {step === "reset" && (
            <form className="space-y-4" onSubmit={(event) => void handleReset(event)}>
              <div className="space-y-2">
                <label htmlFor="reset-code" className="text-sm font-medium text-content">인증번호</label>
                <Input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={codeUsed ? "확인됨" : code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                  disabled={codeUsed}
                  placeholder="메일로 받은 숫자"
                  className="h-12"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="reset-password" className="text-sm font-medium text-content">새 비밀번호</label>
                <Input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={6}
                  placeholder="6자 이상"
                  className="h-12"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="reset-password-confirm" className="text-sm font-medium text-content">새 비밀번호 확인</label>
                <Input
                  id="reset-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={passwordConfirm}
                  onChange={(event) => setPasswordConfirm(event.target.value)}
                  required
                  minLength={6}
                  className="h-12"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Button type="submit" size="lg" className="w-full font-bold" disabled={loading}>
                  비밀번호 변경
                </Button>
                {!codeUsed && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full"
                    onClick={() => void sendCode()}
                    disabled={loading}
                  >
                    인증번호 다시 받기
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full text-content-secondary"
                  onClick={() => {
                    goToStep("request")
                    showMessage("", false)
                  }}
                  disabled={loading}
                >
                  이메일 다시 입력
                </Button>
              </div>
            </form>
          )}

          {step === "done" && (
            <div className="space-y-4 text-center">
              <p role="status" className="text-sm font-semibold text-content">
                비밀번호를 변경했습니다. 새 비밀번호로 로그인해 주세요.
              </p>
              <p className="text-sm text-content-muted">로그인되어 있던 다른 기기에서도 다시 로그인해야 합니다.</p>
            </div>
          )}

          {message && (
            <p role={messageIsError ? "alert" : "status"} className={`text-center text-sm font-semibold ${messageIsError ? "text-danger" : "text-warning"}`}>
              {message}
            </p>
          )}

          {step === "done" ? (
            <Button asChild size="lg" className="w-full font-bold">
              <Link href="/auth">로그인하기</Link>
            </Button>
          ) : (
            <p className="text-center text-sm">
              <Link href="/auth" className="font-semibold text-primary hover:underline">
                로그인으로 돌아가기
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
