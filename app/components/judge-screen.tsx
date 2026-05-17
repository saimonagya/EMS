"use client";

import NextLink from "next/link";
import {
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CardHeader,
  Container,
  Divider,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  Image,
  Input,
  SimpleGrid,
  Stack,
  Stat,
  StatLabel,
  StatNumber,
  Text,
} from "@chakra-ui/react";
import {
  AppShell,
  Banner,
  BannerDescription,
  BannerIcon,
  BannerTitle,
  Navbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  Persona,
  StructuredList,
  StructuredListCell,
  StructuredListItem,
} from "@saas-ui/react";
import {
  approveJudgeApplicationRequest,
  loginJudge,
  logoutJudge,
  rejectJudgeApplicationRequest,
  submitJudgeScore,
} from "@/app/actions";
import { AutoRefresh } from "@/app/components/auto-refresh";
import type {
  DashboardStat,
  JudgeAssignedEvent,
  JudgeApplicationReview,
  JudgeProfile,
  JudgeScoreTarget,
  LeaderboardEntry,
  TeamMember,
} from "@/lib/db";

type JudgeScreenProps = {
  data: {
    stats: DashboardStat[];
    judge: JudgeProfile | null;
    events: JudgeAssignedEvent[];
    reviewQueue: JudgeApplicationReview[];
    scoreTargets: JudgeScoreTarget[];
    leaderboard: LeaderboardEntry[];
  };
  error?: string;
  message?: string;
};

function formatDate(dateString: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(dateString));
}

function formatStatus(status: string | null) {
  if (!status) {
    return "Unscored";
  }

  return status.replace("-", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function statusColor(status: string | null) {
  switch (status) {
    case "approved":
    case "validated":
    case "Open":
      return "green";
    case "pending":
    case "draft":
    case "waitlisted":
      return "orange";
    case "locked":
      return "blue";
    case "disqualified":
    case "rejected":
      return "red";
    default:
      return "gray";
  }
}

function memberSummary(members: TeamMember[]) {
  return members
    .map((member) =>
      member.registrationNumber
        ? `${member.name} (${member.registrationNumber})`
        : member.name,
    )
    .join(", ");
}

function renderBanner(message: string | undefined, error: string | undefined) {
  if (message) {
    const labels: Record<string, string> = {
      "judge-welcome": "Judge panel is ready.",
      "application-approved": "The request was approved and is ready for scoring.",
      "application-rejected": "The request was rejected.",
      "score-saved": "Score draft saved for admin review.",
      "signed-out": "You have been signed out.",
    };

    if (labels[message]) {
      return (
        <Banner status="success" borderRadius="xl">
          <BannerIcon />
          <Box>
            <BannerTitle>Update</BannerTitle>
            <BannerDescription>{labels[message]}</BannerDescription>
          </Box>
        </Banner>
      );
    }
  }

  if (error) {
    const labels: Record<string, string> = {
      "invalid-judge-login": "The judge username or access code was incorrect.",
      "judge-login-required": "Sign in as a judge before scoring.",
      "invalid-application": "The selected application could not be processed.",
      "application-not-approved": "Only approved applications can be scored.",
      "event-full": "The event is already at approved capacity.",
      "missing-record": "The request is not assigned to this judge or no longer exists.",
      "score-locked": "This score is locked and can no longer be edited.",
      "score-save-failed": "The score draft could not be saved.",
    };

    return (
      <Banner status="error" borderRadius="xl">
        <BannerIcon />
        <Box>
          <BannerTitle>Action needed</BannerTitle>
          <BannerDescription>
            {labels[error] ?? "The requested action could not be completed."}
          </BannerDescription>
        </Box>
      </Banner>
    );
  }

  return null;
}

export function JudgeScreen({ data, error, message }: JudgeScreenProps) {
  return (
    <AppShell
      minH="100vh"
      bg="transparent"
      navbar={
        <Navbar borderBottomWidth="1px" borderColor="blackAlpha.100" bg="whiteAlpha.900">
          <NavbarBrand>
            <HStack spacing="3">
              <Image src="/globe.svg" alt="EMS" boxSize="28px" />
              <Heading size="md">EMS Judge</Heading>
            </HStack>
          </NavbarBrand>
          <NavbarContent justifyContent="end" spacing="4">
            <NavbarItem>
              <Button as={NextLink} href="/" size="sm" variant="outline">
                Student portal
              </Button>
            </NavbarItem>
            <NavbarItem>
              <Button as={NextLink} href="/admin" size="sm" variant="outline">
                Admin
              </Button>
            </NavbarItem>
            {data.judge ? (
              <NavbarItem>
                <Persona
                  name={data.judge.name}
                  secondaryLabel={data.judge.expertise}
                  presence="online"
                  size="sm"
                />
              </NavbarItem>
            ) : null}
          </NavbarContent>
        </Navbar>
      }
    >
      <AutoRefresh />
      <Container maxW="7xl" py={{ base: 6, md: 10 }}>
        <Stack spacing="8">
          <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="6">
            <Card borderRadius="2xl" boxShadow="xl" bg="whiteAlpha.950">
              <CardBody>
                <Stack spacing="5">
                  <Badge
                    alignSelf="flex-start"
                    colorScheme="teal"
                    px="3"
                    py="1"
                    borderRadius="full"
                    textTransform="uppercase"
                    letterSpacing="widest"
                  >
                    Judge Panel
                  </Badge>
                  <Box>
                    <Heading size="2xl">Score approved entries as results change.</Heading>
                    <Text mt="3" color="gray.600" maxW="2xl">
                      Drafts stay editable until admin validation and final lock.
                    </Text>
                  </Box>
                </Stack>
              </CardBody>
            </Card>

            <Card borderRadius="2xl" boxShadow="xl" bg="whiteAlpha.950">
              <CardHeader>
                <Heading size="md">
                  {data.judge ? "Judge account" : "Judge login"}
                </Heading>
              </CardHeader>
              <CardBody pt="0">
                {data.judge ? (
                  <Stack spacing="4">
                    <HStack spacing="3">
                      <Avatar name={data.judge.name} />
                      <Box>
                        <Text fontWeight="semibold">{data.judge.name}</Text>
                        <Text color="gray.500" fontSize="sm">
                          {data.judge.username}
                        </Text>
                      </Box>
                    </HStack>
                    <form action={logoutJudge}>
                      <Button type="submit" variant="outline" w="full">
                        Sign out
                      </Button>
                    </form>
                  </Stack>
                ) : (
                  <form action={loginJudge} id="judge-login">
                    <Stack spacing="4">
                      <FormControl isRequired>
                        <FormLabel>Username</FormLabel>
                        <Input name="username" placeholder="Judge username" />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel>Access code</FormLabel>
                        <Input
                          name="accessCode"
                          type="password"
                          placeholder="Access code"
                        />
                      </FormControl>
                      <Button type="submit" colorScheme="teal">
                        Sign in
                      </Button>
                    </Stack>
                  </form>
                )}
              </CardBody>
            </Card>
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} spacing="5">
            {data.stats.map((stat) => (
              <Card key={stat.label} borderRadius="2xl" boxShadow="lg">
                <CardBody>
                  <Stat>
                    <StatLabel>{stat.label}</StatLabel>
                    <StatNumber>{stat.value}</StatNumber>
                  </Stat>
                </CardBody>
              </Card>
            ))}
          </SimpleGrid>

          {renderBanner(message, error)}

          {data.judge ? (
            <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="6">
              <Card borderRadius="2xl" boxShadow="lg">
                <CardHeader>
                  <Heading size="md">Assigned events</Heading>
                </CardHeader>
                <CardBody pt="0">
                  <Stack spacing="4">
                    {data.events.map((event) => (
                      <Card key={event.id} borderRadius="xl" variant="outline">
                        <CardBody>
                          <Flex align="start" justify="space-between" gap="3">
                            <Box>
                              <Heading size="sm">{event.name}</Heading>
                              <Text mt="1" color="gray.500" fontSize="sm">
                                {formatDate(event.startAt)}
                              </Text>
                            </Box>
                            <Badge colorScheme={statusColor(event.status)}>
                              {event.status}
                            </Badge>
                          </Flex>
                          <HStack spacing="2" mt="3" flexWrap="wrap">
                            <Badge variant="subtle" colorScheme="purple">
                              {event.eventType === "team" ? "Team" : "Individual"}
                            </Badge>
                            <Badge variant="subtle" colorScheme="cyan">
                              Team size {event.teamSize}
                            </Badge>
                          </HStack>
                        </CardBody>
                      </Card>
                    ))}
                  </Stack>
                </CardBody>
              </Card>

              <Card borderRadius="2xl" boxShadow="lg">
                <CardHeader>
                  <Heading size="md">Leaderboard</Heading>
                </CardHeader>
                <CardBody pt="0">
                  <StructuredList>
                    {data.leaderboard.map((entry, index) => (
                      <StructuredListItem key={`${entry.eventName}-${entry.participantName}`}>
                        <StructuredListCell>
                          <HStack spacing="3">
                            <Avatar name={entry.participantName} size="sm" />
                            <Box>
                              <Text fontWeight="semibold">
                                #{index + 1} {entry.participantName}
                              </Text>
                              <Text color="gray.500" fontSize="sm">
                                {entry.eventName}
                              </Text>
                            </Box>
                          </HStack>
                        </StructuredListCell>
                        <StructuredListCell flex="0">
                          <Badge colorScheme="teal">{entry.score.toFixed(1)}</Badge>
                        </StructuredListCell>
                      </StructuredListItem>
                    ))}
                  </StructuredList>
                </CardBody>
              </Card>
            </SimpleGrid>
          ) : null}

          {data.judge ? (
            <Card borderRadius="2xl" boxShadow="xl" id="request-review">
              <CardHeader>
                <Heading size="lg">Request review</Heading>
                <Text mt="2" color="gray.500">
                  Verify individual and team registrations for your assigned events.
                </Text>
              </CardHeader>
              <CardBody pt="0">
                <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="5">
                  {data.reviewQueue.map((request) => {
                    const canDecide =
                      request.status === "pending" || request.status === "waitlisted";
                    const displayName = request.teamName ?? request.studentName;

                    return (
                      <Card key={request.id} borderRadius="xl" variant="outline">
                        <CardHeader>
                          <Flex align="start" justify="space-between" gap="3">
                            <Box>
                              <Heading size="md">{displayName}</Heading>
                              <Text mt="1" color="gray.500" fontSize="sm">
                                {request.eventName}
                              </Text>
                            </Box>
                            <Badge colorScheme={statusColor(request.status)}>
                              {formatStatus(request.status)}
                            </Badge>
                          </Flex>
                        </CardHeader>
                        <CardBody pt="0">
                          <Stack spacing="4">
                            <HStack spacing="2" flexWrap="wrap">
                              <Badge variant="subtle" colorScheme="purple">
                                {request.eventType === "team" ? "Team" : "Individual"}
                              </Badge>
                              <Badge variant="subtle" colorScheme="gray">
                                Applied {formatDate(request.appliedAt)}
                              </Badge>
                            </HStack>

                            {request.teamMembers.length ? (
                              <Box>
                                <Text fontWeight="semibold" mb="1">
                                  Group info
                                </Text>
                                <Text color="gray.600" fontSize="sm">
                                  {memberSummary(request.teamMembers)}
                                </Text>
                              </Box>
                            ) : (
                              <Box>
                                <Text fontWeight="semibold" mb="1">
                                  Participant info
                                </Text>
                                <Text color="gray.600" fontSize="sm">
                                  {request.studentName} ({request.registrationNumber})
                                </Text>
                              </Box>
                            )}

                            {canDecide ? (
                              <HStack spacing="3" flexWrap="wrap">
                                <form action={approveJudgeApplicationRequest}>
                                  <input
                                    type="hidden"
                                    name="applicationId"
                                    value={request.id}
                                  />
                                  <Button type="submit" size="sm" colorScheme="teal">
                                    Approve
                                  </Button>
                                </form>
                                <form action={rejectJudgeApplicationRequest}>
                                  <input
                                    type="hidden"
                                    name="applicationId"
                                    value={request.id}
                                  />
                                  <Button type="submit" size="sm" variant="outline">
                                    Reject
                                  </Button>
                                </form>
                              </HStack>
                            ) : null}
                          </Stack>
                        </CardBody>
                      </Card>
                    );
                  })}
                </SimpleGrid>
              </CardBody>
            </Card>
          ) : null}

          {data.judge ? (
            <Card borderRadius="2xl" boxShadow="xl" id="score-queue">
              <CardHeader>
                <Heading size="lg">Score queue</Heading>
              </CardHeader>
              <CardBody pt="0">
                <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="5">
                  {data.scoreTargets.map((target) => {
                    const isLocked = target.scoreStatus === "locked";
                    const metrics = [
                      target.metric1,
                      target.metric2,
                      target.metric3,
                      target.metric4,
                      target.metric5,
                    ];

                    return (
                      <Card
                        key={target.applicationId}
                        borderRadius="xl"
                        id={`score-target-${target.applicationId}`}
                        variant="outline"
                      >
                        <CardHeader>
                          <Flex align="start" justify="space-between" gap="3">
                            <Box>
                              <Heading size="md">{target.participantName}</Heading>
                              <Text mt="1" color="gray.500" fontSize="sm">
                                {target.eventName}
                              </Text>
                            </Box>
                            <Badge colorScheme={statusColor(target.scoreStatus)}>
                              {formatStatus(target.scoreStatus)}
                            </Badge>
                          </Flex>
                        </CardHeader>
                        <CardBody pt="0">
                          <Stack spacing="4">
                            {target.teamMembers.length ? (
                              <Text color="gray.600" fontSize="sm">
                                Roster: {memberSummary(target.teamMembers)}
                              </Text>
                            ) : target.registrationNumber ? (
                              <Text color="gray.600" fontSize="sm">
                                Registration: {target.registrationNumber}
                              </Text>
                            ) : null}

                            <Divider />

                            <form action={submitJudgeScore}>
                              <Stack spacing="4">
                                <input
                                  type="hidden"
                                  name="applicationId"
                                  value={target.applicationId}
                                />
                                <FormControl>
                                  <FormLabel>Round</FormLabel>
                                  <Input
                                    name="roundName"
                                    defaultValue={target.roundName}
                                    isDisabled={isLocked}
                                  />
                                </FormControl>
                                <SimpleGrid columns={{ base: 1, md: 5 }} spacing="3">
                                  {target.rubricMetrics.slice(0, 5).map((metric, index) => (
                                    <FormControl key={metric.name} isRequired>
                                      <FormLabel fontSize="sm">{metric.name}</FormLabel>
                                      <Input
                                        name={`metric${index + 1}`}
                                        type="number"
                                        min="0"
                                        max="10"
                                        step="1"
                                        defaultValue={metrics[index]}
                                        isDisabled={isLocked}
                                      />
                                    </FormControl>
                                  ))}
                                </SimpleGrid>
                                <HStack justify="space-between">
                                  <Text fontWeight="semibold">
                                    Total{" "}
                                    {target.weightedTotal === null
                                      ? "0.0"
                                      : target.weightedTotal.toFixed(1)}
                                  </Text>
                                  <Button
                                    type="submit"
                                    colorScheme="teal"
                                    isDisabled={isLocked}
                                  >
                                    Save score
                                  </Button>
                                </HStack>
                              </Stack>
                            </form>
                          </Stack>
                        </CardBody>
                      </Card>
                    );
                  })}
                </SimpleGrid>
              </CardBody>
            </Card>
          ) : null}
        </Stack>
      </Container>
    </AppShell>
  );
}
