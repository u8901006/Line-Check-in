import { NextAuthOptions } from 'next-auth'
import LineProvider from 'next-auth/providers/line'
import { prisma } from '@line-clock-in/db'

export const authOptions: NextAuthOptions = {
  providers: [
    LineProvider({
      clientId: process.env.LINE_LOGIN_CHANNEL_ID!,
      clientSecret: process.env.LINE_LOGIN_CHANNEL_SECRET!,
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      if (!account) return false

      const employee = await prisma.employee.findUnique({
        where: { lineUserId: account.providerAccountId },
      })

      if (!employee) return false

      return true
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub!
      }
      return session
    },
    async jwt({ token, account }) {
      if (account) {
        token.accessToken = account.access_token
      }
      return token
    },
  },
  pages: {
    signIn: '/login',
  },
}
