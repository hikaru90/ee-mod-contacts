import { beforeEach } from 'vitest'
import { bindTestReaderLocale } from 'eigen-sdk/official/test-kernel'

/** Every unit spec reads English unless it binds another reader language itself. */
beforeEach(() => bindTestReaderLocale('en'))
