# car services.hire

Fleet and car-hire management application exported from the AppDeploy project.

## Live application

https://mathew-car-hire-8w0m6y.v2.appdeploy.ai/

## Features

- User sign-in and account management
- Vehicle inventory and direct photo uploads
- Booking records and booking status management
- KSh 500 monthly subscription workflow using M-Pesa payment-message submission
- Administrator payment verification and approval

## Development

This is a Vite + React + TypeScript frontend with AppDeploy-managed backend routes and storage. Install dependencies with `npm install` and run `npm run dev` in an environment that provides the AppDeploy client SDK.

The backend imports `@appdeploy/sdk` and the frontend imports `@appdeploy/client`. GitHub Pages alone cannot run the app's authentication, database, image storage, or backend API features. The live AppDeploy URL above remains the fully hosted application.

No environment files, credentials, or private keys are included.
